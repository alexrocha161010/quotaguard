// QuotaGuard — modo grupo (QuotaVisor). Opcional: só roda depois que o usuário cola uma chave.
// Envia SÓ números por hora (UTC): modelo, tipo de tarefa, tokens, chamadas e % de cota.
// Nunca envia título/id de conversa, projeto, arquivos, prompts ou código.
// A chave fica em ~/.quotaguard/cloud.json (fora do PLUGIN_DATA, que o Antigravity pode apagar).
import { randomUUID } from 'node:crypto';
import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { categoryOf, groupOf, readQuota } from './engine.mjs';

export const INGEST_URL = process.env.QUOTAVISOR_INGEST_URL || 'https://htksfxaqzsbwkbaklprf.supabase.co/functions/v1/ingest';
export const APP_URL = 'https://quotavisor.pages.dev/app/';
export const TOKEN_RE = /^(?:qg|qvg)_[0-9a-f]{48}$/;
const MAX_ROWS = 1500;           // limite do servidor: 2000 linhas por envio
const FULL_DAYS = 35;            // 1º envio: histórico que o servidor aceita
const RECENT_MS = 48 * 36e5;     // depois: reenvia as últimas 48 h (o servidor guarda o maior total)
const EVERY_MS = 3 * 60e3;

const dir = () => process.env.QUOTAGUARD_HOME || join(homedir(), '.quotaguard');
const file = () => join(dir(), 'cloud.json');

export function readConfig() {
  try { return JSON.parse(readFileSync(file(), 'utf-8')); } catch { return {}; }
}
function writeConfig(c) {
  mkdirSync(dir(), { recursive: true });
  const tmp = file() + '.tmp';
  writeFileSync(tmp, JSON.stringify(c, null, 1), { mode: 0o600 });
  renameSync(tmp, file());
  try { chmodSync(file(), 0o600); } catch {}
}
const patch = (p) => { const c = { ...readConfig(), ...p }; writeConfig(c); return c; };

export function readAccount(dataDir) {
  if (!dataDir) return {};
  try { return JSON.parse(readFileSync(join(dataDir, 'account.json'), 'utf-8')); } catch { return {}; }
}

// Estado para o painel (sem a chave).
export function status() {
  const c = readConfig();
  return {
    connected: !!c.token, prefix: c.token ? c.token.slice(0, c.token.startsWith('qvg_') ? 11 : 10) : null, label: c.label || null,
    email: c.email || null, isGroup: !!c.token?.startsWith('qvg_'),
    connectedAt: c.connected_at || null, lastOk: c.last_ok || null, lastError: c.last_error || null,
    revoked: !!c.revoked, appUrl: APP_URL,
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

// Confere a chave com um envio vazio e guarda.
export async function connect(token, { dataDir, email, name, fetchImpl } = {}) {
  token = String(token || '').trim();
  if (!TOKEN_RE.test(token)) return { ok: false, error: 'invalid_format' };
  const c = readConfig();
  const machine_id = c.machine_id || randomUUID();
  const isGroup = token.startsWith('qvg_');
  const acc = isGroup ? readAccount(dataDir) : {};
  const userEmail = isGroup ? (String(email || acc.email || '').trim().toLowerCase() || null) : null;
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
  writeConfig({
    machine_id, token, ...(userEmail ? { email: userEmail } : {}),
    connected_at: new Date().toISOString(), full_sent: false, revoked: false, last_error: null, last_ok: null, quota_sent: null,
  });
  return { ok: true };
}

export function disconnect() {
  const c = readConfig();
  writeConfig({ machine_id: c.machine_id }); // mantém o id anônimo da máquina
  return { ok: true };
}

let nextTry = 0, fails = 0, running = null;

// Chamado de minuto em minuto pelo servidor do painel; envia a cada 3 min (ou na hora, com force).
export async function sync(engine, dataDir, { force = false, fetchImpl, log = () => {} } = {}) {
  const c = readConfig();
  if (!c.token || c.revoked) return { skipped: true };
  if (!force && Date.now() < nextTry) return { skipped: true };
  if (running) return running;
  running = (async () => {
    try {
      const isGroup = c.token.startsWith('qvg_');
      const acc = isGroup ? readAccount(dataDir) : {};
      const email = isGroup ? (c.email || acc.email || null) : null;
      const display_name = isGroup ? (acc.name || null) : null;
      if (isGroup && !email) {
        patch({ last_error: 'email_required' });
        return { ok: false, error: 'email_required' };
      }
      const events = [...engine.allEvents()];
      const since = c.full_sent ? new Date(Date.now() - RECENT_MS).toISOString() : new Date(Date.now() - FULL_DAYS * 864e5).toISOString();
      const rollups = buildRollups(events, since);
      const q = readQuota(dataDir);
      const quota = q && q.t !== c.quota_sent ? buildQuota(q, events) : [];
      let sent = 0;
      for (let i = 0; i === 0 || i < rollups.length; i += MAX_ROWS) {
        const part = rollups.slice(i, i + MAX_ROWS);
        const res = await post(c.token, {
          machine_id: c.machine_id,
          ...(email ? { email, display_name } : {}),
          rollups: part,
          quota: i === 0 ? quota : [],
        }, fetchImpl);
        if (res.status === 401) {
          patch({ revoked: true, last_error: 'invalid_token' });
          log('QuotaVisor: chave recusada (revogada?)');
          return { ok: false, error: 'invalid_token' };
        }
        if (res.status !== 200 || !res.data?.ok) throw new Error(res.data?.error || `HTTP ${res.status}`);
        sent += part.length;
      }
      patch({ full_sent: true, last_ok: new Date().toISOString(), last_error: null, ...(email && !c.email ? { email } : {}), ...(quota.length ? { quota_sent: q.t } : {}) });
      fails = 0; nextTry = Date.now() + EVERY_MS;
      return { ok: true, rows: sent, quota: quota.length };
    } catch (e) {
      fails++;
      nextTry = Date.now() + Math.min(30 * 60e3, EVERY_MS * 2 ** Math.min(fails - 1, 4));
      patch({ last_error: e?.name === 'TimeoutError' || /fetch failed/i.test(e?.message) ? 'offline' : String(e?.message || e).slice(0, 120) });
      log(`QuotaVisor: falha no envio: ${e?.message || e}`);
      return { ok: false, error: 'retry' };
    } finally { running = null; }
  })();
  return running;
}
