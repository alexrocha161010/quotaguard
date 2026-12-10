// QuotaGuard — leitura da cota (recarregado a cada ciclo; pode mudar sem reiniciar).
// Usa só RetrieveUserQuotaSummary (leitura). Guarda apenas: grupo, modelos do grupo,
// janela (semanal/5h), fração restante e hora de renovação, mais a conta ativa (só local).
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { statSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SHARED = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'shared');
const fresh = (f) => import(pathToFileURL(join(SHARED, f)).href + `?v=${(() => { try { return statSync(join(SHARED, f)).mtimeMs; } catch { return 0; } })()}`);

function modelsFrom(desc = '') {
  const m = String(desc).match(/Models within this group:\s*(.+?)(?:\.\s|\.$|$)/i);
  return m ? m[1].split(',').map((s) => s.trim()).filter(Boolean) : [];
}

export async function tick({ rpc, DATA, log }) {
  try { await refreshOnUpdate({ rpc, DATA, log }); } catch (e) { log(`recarregar painel: ${e?.message || e}`); }
  try { await healMcp({ rpc, DATA, log }); } catch (e) { log(`religar: ${e?.message || e}`); }
  let acct = null;
  try { acct = await planTick({ rpc, DATA, log }); } catch (e) { log(`plano: ${e?.message || e}`); }
  const r = await rpc('RetrieveUserQuotaSummary');
  if (r.status !== 200) { log(`RetrieveUserQuotaSummary HTTP ${r.status}`); return; }
  const raw = JSON.parse(r.text);
  const groups = (raw?.response?.groups || []).map((g) => ({
    name: g.displayName || '',
    models: modelsFrom(g.description),
    buckets: (g.buckets || []).map((b) => ({
      window: b.window || '',
      remaining: typeof b.remainingFraction === 'number' ? b.remainingFraction : null,
      reset: b.resetTime || null,
    })),
  }));
  if (!groups.length) { log('resposta sem grupos'); return; }
  // acct: de qual conta é esta leitura (fica só nesta máquina; o envio ao grupo usa para não misturar famílias)
  const snap = { t: new Date().toISOString(), groups, ...(acct ? { acct } : {}) };
  try { await notifyLow(groups, DATA, log); } catch (e) { log(`notificação: ${e?.message || e}`); }
  const latestFile = join(DATA, 'quota_latest.json');
  const prev = existsSync(latestFile) ? readFileSync(latestFile, 'utf-8') : '';
  writeFileSync(latestFile, JSON.stringify(snap));
  // Histórico enxuto: grava só se algum bucket mudou >= 1 ponto percentual
  // ou renovou (resetTime diferente). ~dezenas de linhas por semana, não milhares.
  const lastFile = join(DATA, 'quota_last_logged.json');
  let last = null;
  try { last = JSON.parse(readFileSync(lastFile, 'utf-8')); } catch {}
  const flat = (s) => s.groups.flatMap((g) => g.buckets.map((b) => ({ k: `${g.name}|${b.window}`, r: b.remaining, reset: b.reset })));
  const now = flat(snap);
  const before = last ? Object.fromEntries(flat(last).map((x) => [x.k, x])) : {};
  const changed = !last || now.some((x) => !before[x.k] || before[x.k].reset !== x.reset
    || x.r == null || before[x.k].r == null || Math.abs(x.r - before[x.k].r) >= 0.01);
  if (changed) {
    appendFileSync(join(DATA, 'quota.jsonl'), JSON.stringify(snap) + '\n');
    writeFileSync(lastFile, JSON.stringify(snap));
  }
}

// Plano da conta: lê GetUserStatus e guarda SÓ campos de plano/tier/assinatura.
// E-mail, nomes (inclui family_name = sobrenome), foto, ids → descartados.
const PLAN_KEY = /plan|tier|subscri|g1|household|seat|member|sku|offer|entitle/i;
const PII_KEY = /email|family_?name|given|display_?name|photo|avatar|picture|phone|user_?id|account_?id|obfuscated|token|^name$/i;
function pickPlan(o, path = [], out = {}) {
  if (o == null) return out;
  if (Array.isArray(o)) { o.forEach((v, i) => pickPlan(v, [...path, i], out)); return out; }
  if (typeof o === 'object') { for (const [k, v] of Object.entries(o)) { if (!PII_KEY.test(k) && !/cascadeModelConfig|allowedTiers/.test(k)) pickPlan(v, [...path, k], out); } return out; }
  const p = path.join('.');
  if (PLAN_KEY.test(p) && !/@/.test(String(o))) out[p] = o;
  return out;
}
let lastPlan = 0;
// A cada ciclo (2 min): qual conta Google está ativa. Quem alterna contas (famílias diferentes)
// precisa que cada chamada de modelo e cada leitura de cota fique com a conta certa.
// O plano (plan.json) continua sendo regravado só de hora em hora.
export async function planTick({ rpc, DATA, log }) {
  const accFile = join(DATA, 'account.json');
  const r = await rpc('GetUserStatus');
  if (r.status !== 200) { log(`GetUserStatus HTTP ${r.status}`); return null; }
  const raw = JSON.parse(r.text);
  if (!existsSync(join(DATA, 'plan.json')) || Date.now() - lastPlan >= 60 * 60 * 1000) {
    lastPlan = Date.now();
    writeFileSync(join(DATA, 'plan.json'), JSON.stringify({ t: new Date().toISOString(), fields: pickPlan(raw) }, null, 1));
  }
  const email = raw?.userStatus?.email ? String(raw.userStatus.email).trim().toLowerCase() : null;
  const name = raw?.userStatus?.name ? String(raw.userStatus.name).trim() : null;
  if (!email) return null;
  let prev = {};
  try { prev = JSON.parse(readFileSync(accFile, 'utf-8')); } catch {}
  if (prev.email !== email || prev.name !== name || Date.now() - Date.parse(prev.t || 0) > 60 * 60 * 1000) {
    writeFileSync(accFile, JSON.stringify({ t: new Date().toISOString(), email, name }, null, 1), { mode: 0o600 });
  }
  const logFile = join(DATA, 'account_log.jsonl');
  let last = null;
  try { last = JSON.parse(readFileSync(logFile, 'utf-8').trim().split('\n').at(-1)); } catch {}
  if (last?.email !== email) {
    appendFileSync(logFile, JSON.stringify({ t: new Date().toISOString(), email }) + '\n', { mode: 0o600 });
    if (last?.email) log('troca de conta do Antigravity detectada');
  }
  return email;
}

// Notificação do sistema quando a cota de um grupo cai a 25% / 10%.
// Uma vez por ciclo (grupo + janela + renovação + limite). Texto vai por argumento/env, nunca por shell.
const SHORT = { 'Gemini Models': 'Gemini', 'Claude and GPT models': 'Claude/GPT' };
async function notifyLow(groups, DATA, log) {
  const { t } = await fresh('i18n.mjs');
  const { resolveLang } = await fresh('lang.mjs');
  const L = resolveLang(DATA);
  const f = join(DATA, 'notify_sent.json');
  let sent = [];
  try { sent = JSON.parse(readFileSync(f, 'utf-8')); } catch {}
  const out = [];
  for (const g of groups) for (const b of g.buckets) {
    if (b.remaining == null || !b.reset) continue;
    const thr = b.remaining <= 0.10 ? 10 : b.remaining <= 0.25 ? 25 : 0;
    if (!thr) continue;
    const key = `${g.name}|${b.window}|${b.reset}|${thr}`;
    if (sent.includes(key)) continue;
    sent.push(key);
    const win = ['weekly', '5h'].includes(b.window) ? t(L, `nw_${b.window}`) : b.window;
    const when = new Date(b.reset).toLocaleString(t(L, 'locale'), { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    out.push(t(L, 'notify_low', { group: SHORT[g.name] || g.name, win, p: Math.round(b.remaining * 100), when }));
  }
  if (!out.length) return;
  writeFileSync(f, JSON.stringify(sent.slice(-200)));
  for (const msg of out) { osNotify('QuotaGuard', msg, log); log(`notificado: ${msg}`); }
}

export function osNotify(title, msg, log = () => {}) {
  const cb = (e) => { if (e) log(`notificação falhou: ${e.message}`); };
  if (process.platform === 'darwin') {
    execFile('osascript', ['-e', 'on run argv', '-e', 'display notification (item 2 of argv) with title (item 1 of argv)', '-e', 'end run', title, msg], cb);
  } else if (process.platform === 'win32') {
    const ps = 'Add-Type -AssemblyName System.Windows.Forms; $n=New-Object System.Windows.Forms.NotifyIcon; $n.Icon=[System.Drawing.SystemIcons]::Information; $n.Visible=$true; $n.ShowBalloonTip(10000,$env:QG_T,$env:QG_M,"Warning"); Start-Sleep 11; $n.Dispose()';
    execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { env: { ...process.env, QG_T: title, QG_M: msg }, windowsHide: true }, cb);
  } else {
    execFile('notify-send', [title, msg], cb);
  }
}


// Depois de uma atualização, o Antigravity segue com o painel antigo em memória.
// Quando a versão instalada muda, pede para ele recarregar o servidor do painel (uma vez por versão).
export async function refreshOnUpdate({ rpc, DATA, log }) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  let v = '';
  try { v = JSON.parse(readFileSync(join(root, 'plugin.json'), 'utf-8')).version || ''; } catch { return; }
  const f = join(DATA, 'mcp_refreshed.json');
  let last = '';
  try { last = JSON.parse(readFileSync(f, 'utf-8')).v || ''; } catch {}
  if (!v || v === last) return;
  writeFileSync(f, JSON.stringify({ v, t: Date.now() }));
  const r = await rpc('RefreshMcpServers', { serverName: 'quotaguard_guard' });
  log(`versão ${v} instalada; pedido para recarregar o painel: HTTP ${r.status} ${String(r.text).slice(0, 200)}`);
}

// Autocorreção: se o servidor do painel (quotaguard_guard) parou de dar sinal de vida,
// pede ao Antigravity para religá-lo (no máximo 1x a cada 30 min).
export async function healMcp({ rpc, DATA, log }) {
  let beat = 0;
  try { beat = Number(readFileSync(join(DATA, 'mcp_heartbeat'), 'utf-8')) || 0; } catch {}
  if (Date.now() - beat < 5 * 60_000) return;
  const f = join(DATA, 'mcp_heal.json');
  let last = 0;
  try { last = JSON.parse(readFileSync(f, 'utf-8')).t || 0; } catch {}
  if (Date.now() - last < 30 * 60_000) return;
  writeFileSync(f, JSON.stringify({ t: Date.now() }));
  const r = await rpc('RefreshMcpServers', { serverName: 'quotaguard_guard' });
  log(`servidor do painel sem sinal de vida; pedido para religar: HTTP ${r.status}`);
}
