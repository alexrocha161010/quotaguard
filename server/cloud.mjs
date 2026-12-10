// QuotaGuard — modo grupo (QuotaVisor). Opcional: só roda depois que o usuário cola uma chave.
// Envia SÓ números por hora (UTC): modelo, tipo de tarefa, tokens, chamadas e % de cota.
// Nunca envia título/id de conversa, projeto, arquivos, prompts ou código.
// A chave fica em ~/.quotaguard/cloud.json (fora do PLUGIN_DATA, que o Antigravity pode apagar).
import { randomUUID } from 'node:crypto';
import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { categoryOf, groupOf, readQuota } from './engine.mjs';

export const INGEST_URL = process.env.QUOTAVISOR_INGEST_URL || 'https://htksfxaqzsbwkbaklprf.supabase.co/functions/v1/ingest';
export const APP_URL = 'https://quotavisor.pages.dev/app/';
export const GROUP_URL = process.env.QUOTAVISOR_GROUP_URL || INGEST_URL.replace(/\/ingest$/, '/group');
export const TOKEN_RE = /^(?:qg|qvg)_[0-9a-f]{48}$/;
const MAX_ROWS = 1500;           // limite do servidor: 2000 linhas por envio
const FULL_DAYS = 35;            // 1º envio: histórico que o servidor aceita
const RECENT_MS = 48 * 36e5;     // depois: reenvia as últimas 48 h (o servidor guarda o maior total)
const EVERY_MS = 3 * 60e3;

const dir = () => process.env.QUOTAGUARD_HOME || join(homedir(), '.quotaguard');
const file = () => join(dir(), 'cloud.json');

// cloud.json: { machine_id, links: { "<e-mail da conta Google>": { token, connected_at, ... } } }
// Cada conta do Antigravity tem a sua chave: quem alterna contas (famílias diferentes) manda
// cada uma para o grupo certo; conta sem chave não envia nada. Chave '' = ainda sem conta conhecida.
const LINK_KEYS = ['token', 'label', 'connected_at', 'full_sent', 'revoked', 'last_error', 'last_ok', 'quota_sent'];
function normalize(c) {
  if (!c.links) c.links = {};
  if (c.token) { // formato antigo (≤ 0.5.2): uma chave só, presa ao e-mail do momento da conexão
    const k = c.email || '';
    c.links[k] = Object.fromEntries(LINK_KEYS.map((x) => [x, c[x] ?? null]));
    c.legacy_email = c.email || null;
    for (const x of [...LINK_KEYS, 'email']) delete c[x];
  }
  return c;
}
export function readConfig() {
  try { return normalize(JSON.parse(readFileSync(file(), 'utf-8'))); } catch { return normalize({}); }
}
function writeConfig(c) {
  mkdirSync(dir(), { recursive: true });
  const tmp = file() + '.tmp';
  writeFileSync(tmp, JSON.stringify(c, null, 1), { mode: 0o600 });
  renameSync(tmp, file());
  try { chmodSync(file(), 0o600); } catch {}
}
const patchLink = (email, p) => { const c = readConfig(); c.links[email] = { ...(c.links[email] || {}), ...p }; writeConfig(c); return c; };

export function readAccount(dataDir) {
  if (!dataDir) return {};
  try { return JSON.parse(readFileSync(join(dataDir, 'account.json'), 'utf-8')); } catch { return {}; }
}
const curEmail = (dataDir) => { const e = readAccount(dataDir).email; return e ? String(e).trim().toLowerCase() : ''; };

// Linha do tempo das contas (account_log.jsonl: {t, email}), gravada pelo sidecar a cada 2 min
// e aqui a cada envio. Diz de qual conta é cada chamada de modelo.
export function readAccountLog(dataDir) {
  try {
    return readFileSync(join(dataDir, 'account_log.jsonl'), 'utf-8').split('\n').filter(Boolean)
      .map((l) => { try { return JSON.parse(l); } catch { return null; } })
      .filter((x) => x?.t && x.email).sort((a, b) => a.t.localeCompare(b.t));
  } catch { return []; }
}
export function noteAccount(dataDir, email, t = new Date().toISOString()) {
  if (!dataDir || !email) return;
  const log = readAccountLog(dataDir);
  if (log.at(-1)?.email === email) return;
  mkdirSync(dataDir, { recursive: true });
  appendFileSync(join(dataDir, 'account_log.jsonl'), JSON.stringify({ t, email }) + '\n', { mode: 0o600 });
}
// Conta ativa num instante: a última troca antes dele (antes da 1ª troca registrada = a 1ª conta).
export function accountAt(log, t) {
  if (!log.length) return '';
  let cur = log[0].email;
  for (const x of log) { if (x.t <= t) cur = x.email; else break; }
  return cur;
}

// Estado para o painel (sem a chave).
export function status(dataDir) {
  const c = readConfig();
  const acc = curEmail(dataDir);
  const k = acc && c.links[acc] ? acc : (c.links[''] ? '' : (!acc && Object.keys(c.links).length === 1 ? Object.keys(c.links)[0] : null));
  const l = k == null ? null : c.links[k];
  const others = Object.keys(c.links).filter((x) => x !== k && c.links[x]?.token);
  return {
    connected: !!l?.token, prefix: l?.token ? l.token.slice(0, l.token.startsWith('qvg_') ? 11 : 10) : null, label: l?.label || null,
    email: k || acc || null, account: acc || null, isGroup: !!l?.token?.startsWith('qvg_'),
    connectedAt: l?.connected_at || null, lastOk: l?.last_ok || null, lastError: l?.last_error || null,
    revoked: !!l?.revoked, appUrl: APP_URL,
    paused: !!acc && !l?.token && others.length > 0, // trocou para uma conta sem chave: nada é enviado
    otherAccounts: others.length,
  };
}

// ------------------------------------------------------------------ lote

const hourUTC = (iso) => { const d = new Date(iso); d.setUTCMinutes(0, 0, 0); return d.toISOString(); };

// Eventos (etapas com modelo) → linhas por (hora UTC, modelo, categoria da conversa).
export function buildRollups(events, sinceIso) {
  const list = [...events].filter((e) => e.m && !e.n && e.t >= sinceIso);
  // categoria igual à do painel: calculada por conversa
  const conv = new Map();
  for (const e of list) {
    let c = conv.get(e.c);
    if (!c) { c = { tl: {}, x: {} }; conv.set(e.c, c); }
    for (const [k, v] of Object.entries(e.tl || {})) c.tl[k] = (c.tl[k] || 0) + v;
    for (const [k, v] of Object.entries(e.x || {})) c.x[k] = (c.x[k] || 0) + v;
  }
  const cat = new Map([...conv].map(([id, c]) => [id, categoryOf(c.tl, c.x)]));
  const rows = new Map();
  for (const e of list) {
    const bucket = hourUTC(e.t);
    const category = cat.get(e.c) || 'other';
    const key = `${bucket}|${e.m}|${category}`;
    let r = rows.get(key);
    if (!r) { r = { bucket_start: bucket, model: String(e.m).slice(0, 120), category, input_tokens: 0, output_tokens: 0, cache_tokens: 0, calls: 0 }; rows.set(key, r); }
    r.input_tokens += e.i || 0; r.output_tokens += e.o || 0; r.cache_tokens += e.k || 0; r.calls += 1;
  }
  return [...rows.values()].sort((a, b) => a.bucket_start.localeCompare(b.bucket_start));
}

// Cota: um valor por janela. Usa o grupo de modelos que esta máquina mais usou nos últimos 7 dias
// (a conta tem um grupo Gemini e outro Claude/GPT; o que importa é o que a pessoa usa).
export function buildQuota(quota, events) {
  if (!quota?.groups?.length || !quota.t) return [];
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const use = new Map();
  for (const e of events) {
    if (!e.m || e.t < since) continue;
    const g = groupOf(quota, e.m);
    if (g) use.set(g.name, (use.get(g.name) || 0) + (e.i || 0) + (e.o || 0) + (e.k || 0));
  }
  const g = [...quota.groups].sort((a, b) => (use.get(b.name) || 0) - (use.get(a.name) || 0))[0];
  return (g.buckets || [])
    .filter((b) => ['weekly', '5h'].includes(b.window) && typeof b.remaining === 'number')
    .map((b) => ({
      window_kind: b.window,
      remaining_pct: Math.round(Math.min(1, Math.max(0, b.remaining)) * 10000) / 100,
      resets_at: b.reset || null,
      captured_at: quota.t,
    }));
}

// ------------------------------------------------------------------ envio

async function post(token, body, fetchImpl = fetch) {
  const r = await fetchImpl(INGEST_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  let data = null;
  try { data = await r.json(); } catch {}
  return { status: r.status, data };
}

// Confere a chave com um envio vazio e guarda, ligada à conta do Antigravity ativa agora.
export async function connect(token, { dataDir, email, name, fetchImpl } = {}) {
  token = String(token || '').trim();
  if (!TOKEN_RE.test(token)) return { ok: false, error: 'invalid_format' };
  const c = readConfig();
  const machine_id = c.machine_id || randomUUID();
  const isGroup = token.startsWith('qvg_');
  const acc = readAccount(dataDir);
  const accEmail = String(email || acc.email || '').trim().toLowerCase() || null;
  const userEmail = isGroup ? accEmail : null;
  const displayName = isGroup ? (String(name || acc.name || '').trim() || null) : null;
  if (isGroup && !userEmail) return { ok: false, error: 'email_required' };
  let res;
  try {
    res = await post(token, {
      machine_id,
      ...(userEmail ? { email: userEmail, display_name: displayName } : {}),
      rollups: [],
      quota: [],
    }, fetchImpl);
  } catch { return { ok: false, error: 'offline' }; }
  if (res.status === 401) return { ok: false, error: 'invalid_token' };
  if (res.data?.error === 'email_required') return { ok: false, error: 'email_required' };
  if (res.data?.error === 'email_not_invited') return { ok: false, error: 'email_not_invited' };
  if (res.status !== 200 || !res.data?.ok) return { ok: false, error: 'server' };
  const k = accEmail || '';
  if (k) { delete c.links['']; noteAccount(dataDir, k); }
  c.machine_id = machine_id;
  c.links[k] = { token, connected_at: new Date().toISOString(), full_sent: false, revoked: false, last_error: null, last_ok: null, quota_sent: null };
  writeConfig(c);
  groupCache.clear();
  return { ok: true };
}

// Desliga só a chave da conta ativa (as das outras contas continuam).
export function disconnect(dataDir) {
  const c = readConfig();
  const acc = curEmail(dataDir);
  if (acc && c.links[acc]) delete c.links[acc];
  else if (c.links['']) delete c.links[''];
  else if (!acc) c.links = {};
  writeConfig(c);
  groupCache.clear();
  return { ok: true };
}

let nextTry = 0, fails = 0, running = null;

// Chamado de minuto em minuto pelo servidor do painel; envia a cada 3 min (ou na hora, com force).
export async function sync(engine, dataDir, { force = false, fetchImpl, log = () => {} } = {}) {
  let c = readConfig();
  if (!Object.values(c.links).some((l) => l?.token && !l.revoked)) return { skipped: true };
  if (!force && Date.now() < nextTry) return { skipped: true };
  if (running) return running;
  running = (async () => {
    try {
      const acc = readAccount(dataDir);
      const cur = curEmail(dataDir);
      // migração: o histórico de antes desta versão é da conta que estava ligada
      if (c.legacy_email) {
        mkdirSync(dataDir, { recursive: true });
        appendFileSync(join(dataDir, 'account_log.jsonl'), JSON.stringify({ t: '1970-01-01T00:00:00.000Z', email: c.legacy_email }) + '\n', { mode: 0o600 });
        delete c.legacy_email; writeConfig(c);
      }
      if (cur) noteAccount(dataDir, cur);
      // chave instalada sem conta conhecida (--key): fica com a conta ativa
      if (cur && c.links['']?.token && !c.links[cur]) { c.links[cur] = c.links['']; delete c.links['']; writeConfig(c); }
      c = readConfig();
      const accLog = readAccountLog(dataDir);
      const all = [...engine.allEvents()];
      const q = readQuota(dataDir);
      const out = { ok: true, rows: 0, quota: 0 };
      for (const [email, l] of Object.entries(c.links)) {
        if (!l?.token || l.revoked) continue;
        const isGroup = l.token.startsWith('qvg_');
        if (isGroup && !email) { patchLink(email, { last_error: 'email_required' }); out.ok = false; out.error = 'email_required'; continue; }
        // só o que foi feito com esta conta (sem linha do tempo = máquina de uma conta só)
        const events = email && accLog.length ? all.filter((e) => accountAt(accLog, e.t) === email) : all;
        const since = l.full_sent ? new Date(Date.now() - RECENT_MS).toISOString() : new Date(Date.now() - FULL_DAYS * 864e5).toISOString();
        const rollups = buildRollups(events, since);
        // cota: só a leitura feita com esta conta ativa
        const qOwner = q?.acct || cur;
        const quota = q && q.t !== l.quota_sent && (!email || !qOwner || qOwner === email) ? buildQuota(q, events) : [];
        const display_name = isGroup && email === cur ? (acc.name || null) : null;
        let sent = 0;
        for (let i = 0; i === 0 || i < rollups.length; i += MAX_ROWS) {
          const part = rollups.slice(i, i + MAX_ROWS);
          const res = await post(l.token, {
            machine_id: c.machine_id,
            ...(isGroup ? { email, display_name } : {}),
            rollups: part,
            quota: i === 0 ? quota : [],
          }, fetchImpl);
          if (res.status === 401) {
            patchLink(email, { revoked: true, last_error: 'invalid_token' });
            log(`QuotaVisor: chave recusada (revogada?) · ${email || 'sem conta'}`);
            out.ok = false; out.error = 'invalid_token'; sent = -1; break;
          }
          if (res.status !== 200 || !res.data?.ok) throw new Error(res.data?.error || `HTTP ${res.status}`);
          sent += part.length;
        }
        if (sent < 0) continue;
        patchLink(email, { full_sent: true, last_ok: new Date().toISOString(), last_error: null, ...(quota.length ? { quota_sent: q.t } : {}) });
        out.rows += sent; out.quota += quota.length;
      }
      if (out.rows > 0 || out.quota > 0) groupCache.clear();
      fails = 0; nextTry = Date.now() + EVERY_MS;
      return out;
    } catch (e) {
      fails++;
      nextTry = Date.now() + Math.min(30 * 60e3, EVERY_MS * 2 ** Math.min(fails - 1, 4));
      const err = e?.name === 'TimeoutError' || /fetch failed/i.test(e?.message) ? 'offline' : String(e?.message || e).slice(0, 120);
      const cc = readConfig(); for (const k of Object.keys(cc.links)) cc.links[k].last_error = err; writeConfig(cc);
      log(`QuotaVisor: falha no envio: ${e?.message || e}`);
      return { ok: false, error: 'retry' };
    } finally { running = null; }
  })();
  return running;
}

// ------------------------------------------------------------------ grupo (leitura)

// Consumo e cota de cada membro do grupo da conta ativa (para o painel). Cache de 2 min por período.
const groupCache = new Map();
function periodDays(periodo, since) {
  if (!periodo || periodo === 'semana') return null;
  if (periodo === 'hoje') return 1;
  if (periodo === '7d') return 7;
  if (periodo === '30d') return 30;
  if (periodo === 'mes' && since) return Math.max(1, Math.ceil((Date.now() - Date.parse(since)) / 86400e3));
  if (periodo === 'tudo') return 90;
  return null;
}

export async function groupSummary(dataDir, { force = false, fetchImpl = fetch, periodo = 'semana', since = '' } = {}) {
  const c = readConfig();
  const acc = curEmail(dataDir);
  const k = acc && c.links[acc] ? acc : (c.links[''] ? '' : null);
  const l = k == null ? null : c.links[k];
  if (!l?.token || l.revoked) return null;
  const days = periodDays(periodo, since);
  const wantSince = periodo && periodo !== 'semana' ? (since || null) : null;
  const ck = `${k}|${l.token.slice(0, 12)}|${periodo || 'semana'}|${wantSince || ''}`;
  const hit = groupCache.get(ck);
  if (!force && hit && Date.now() - hit.at < 120_000) return hit.data;
  const body = {
    ...(k ? { email: k } : {}),
    ...(days != null ? { days } : {}),
    ...(wantSince ? { since: wantSince } : {}),
  };
  let entry;
  try {
    const r = await fetchImpl(GROUP_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${l.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    const data = await r.json().catch(() => null);
    entry = { at: Date.now(), data: data?.ok ? { ...data, periodo } : { ok: false, error: data?.error || `HTTP ${r.status}` } };
  } catch { entry = { at: Date.now(), data: { ok: false, error: 'offline' } }; }
  groupCache.set(ck, entry);
  return entry.data;
}
