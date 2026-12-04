#!/usr/bin/env node
// QuotaGuard — hook PreInvocation do Antigravity.
// Roda antes de cada chamada ao modelo, lê SÓ números do histórico da conversa
// e, quando passa de um limite, mostra um aviso para o usuário. O modelo não
// recebe nada (systemMessage vazio) → o aviso não gasta token.
// Sempre devolve JSON válido; qualquer erro vira "{}" (nunca trava o agente).
import { createHash } from 'node:crypto';
import {
  appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync,
  readSync, renameSync, statSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { groupOf, readQuota, tierOf } from './engine.mjs';

export const LIMITS = {
  ctxWarn: 150_000,   // contexto por chamada: 1º aviso
  ctxStrong: 300_000, // contexto por chamada: aviso forte
  reworkEdits: 6,     // mesmo arquivo editado N vezes
  shortMsg: 20,       // mensagem "curta" ("opa", "oi") (só o tamanho é olhado)
};
const EDIT_TOOLS = new Set(['edit_file', 'replace_file_content', 'write_file', 'write_to_file', 'multi_replace_file_content']);

const out = (o) => process.stdout.write(JSON.stringify(o));

function readStdin() {
  try { return JSON.parse(readFileSync(0, 'utf-8') || '{}'); } catch { return {}; }
}

function dataDir() {
  const d = process.env.PLUGIN_DATA || join(homedir(), '.quotaguard');
  mkdirSync(join(d, 'hook'), { recursive: true });
  return d;
}

// Estado por conversa (um arquivo por conversa: conversas em paralelo não brigam).
function loadConv(dir, conv) {
  const f = join(dir, 'hook', `${conv}.json`);
  try { return JSON.parse(readFileSync(f, 'utf-8')); } catch {
    return { offset: 0, calls: 0, lastCtx: 0, maxCtx: 0, lastModel: '', files: {}, alerted: [], lastType: '' };
  }
}
function saveConv(dir, conv, st) {
  const f = join(dir, 'hook', `${conv}.json`);
  writeFileSync(f + '.tmp', JSON.stringify(st));
  renameSync(f + '.tmp', f);
}

function transcriptOf(p) {
  if (p.transcriptPath && existsSync(p.transcriptPath)) return p.transcriptPath;
  const base = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR || join(homedir(), '.gemini', 'antigravity');
  const f = join(base, 'brain', String(p.conversationId || ''), '.system_generated', 'logs', 'transcript.jsonl');
  return existsSync(f) ? f : null;
}

// Lê só o pedaço novo do histórico desde a última vez.
function advance(st, file) {
  const size = statSync(file).size;
  if (size < st.offset) Object.assign(st, { offset: 0, calls: 0, lastCtx: 0, maxCtx: 0, files: {} });
  if (size === st.offset) return;
  const len = size - st.offset;
  const buf = Buffer.alloc(len);
  const fd = openSync(file, 'r');
  try { readSync(fd, buf, 0, len, st.offset); } finally { closeSync(fd); }
  const nl = buf.lastIndexOf(0x0a);
  if (nl < 0) return;
  st.offset += nl + 1;
  for (const line of buf.subarray(0, nl + 1).toString('utf-8').split('\n')) {
    if (!line) continue;
    let d; try { d = JSON.parse(line); } catch { continue; }
    if (d.type) st.lastType = d.type;
    if (typeof d.model === 'string' && d.model) {
      st.calls++;
      st.lastModel = d.model;
      st.lastCtx = (d.input_tokens || 0) + (d.cache_read_tokens || 0);
      st.maxCtx = Math.max(st.maxCtx, st.lastCtx);
    }
    for (const tc of Array.isArray(d.tool_calls) ? d.tool_calls : []) {
      if (!EDIT_TOOLS.has(String(tc?.name || '').trim())) continue;
      const a = tc.args || {};
      const p = String(a.Path || a.path || a.TargetFile || a.file_path || '').trim().replace(/^["']+|["']+$/g, '');
      if (!p) continue;
      const h = createHash('sha1').update(p).digest('hex').slice(0, 10);
      st.files[h] = { n: (st.files[h]?.n || 0) + 1, name: p.split(/[\\/]/).pop() };
    }
  }
}

const k = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1e3)}k`;

export function decide(st, p) {
  const alerts = [];
  const once = (key, text) => { if (!st.alerted.includes(key)) { st.alerted.push(key); alerts.push({ key, text }); } };

  // 1) Conversa inchada
  if (st.lastCtx >= LIMITS.ctxStrong) {
    once('ctx300', `🔴 **QuotaGuard** · Esta conversa já envia **${k(st.lastCtx)} tokens de contexto a cada chamada** (${st.calls} chamadas até agora). Cada nova mensagem aqui custa caro. Se puder, peça um resumo e continue numa **conversa nova**.`);
  } else if (st.lastCtx >= LIMITS.ctxWarn) {
    once('ctx150', `🟡 **QuotaGuard** · Esta conversa passou de **${k(st.lastCtx)} tokens de contexto** por chamada (${st.calls} chamadas). Se o assunto mudou, abrir uma **conversa nova** sai bem mais barato.`);
  }

  // 2) Modelo pesado para uma mensagem curta no início da conversa
  const model = /gemini|claude|gpt|opus|sonnet|haiku|flash/i.test(p.modelName || '') ? p.modelName : st.lastModel;
  const msgLen = String(p.lastUserInput || '').trim().length;
  const turnStart = st.lastType === 'USER_INPUT' || st.calls === 0;
  if (turnStart && st.calls <= 1 && model && tierOf(model) === 'Pesado' && msgLen > 0 && msgLen <= LIMITS.shortMsg) {
    once('heavy-short', `🟡 **QuotaGuard** · Mensagem curta num modelo **pesado** (${model}). Para perguntas rápidas, um modelo médio ou leve resolve e poupa cota.`);
  }

  // 3) Retrabalho: mesmo arquivo editado muitas vezes
  for (const [h, f] of Object.entries(st.files)) {
    if (f.n >= LIMITS.reworkEdits) {
      once(`rework-${h}`, `🟡 **QuotaGuard** · O arquivo **${f.name}** já foi editado **${f.n}x** nesta conversa. Vale parar, revisar o plano e dar uma instrução mais precisa antes de seguir.`);
    }
  }
  return alerts;
}

// Cota do grupo do modelo em uso: avisa em 25% e 10% restantes, uma vez por ciclo (para todas as conversas).
function quotaAlerts(dir, model) {
  const q = readQuota(dir);
  const g = model ? groupOf(q, model) : null;
  if (!g) return [];
  const f = join(dir, 'hook', '_quota_alerted.json');
  let done = [];
  try { done = JSON.parse(readFileSync(f, 'utf-8')); } catch {}
  const outA = [];
  for (const b of g.buckets) {
    if (b.remaining == null || !b.reset) continue;
    const thr = b.remaining <= 0.10 ? 10 : b.remaining <= 0.25 ? 25 : 0;
    if (!thr) continue;
    const key = `${g.name}|${b.window}|${b.reset}|${thr}`;
    if (done.includes(key)) continue;
    done.push(key);
    const when = new Date(b.reset).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const jan = b.window === 'weekly' ? 'semanal' : b.window === '5h' ? 'de 5 horas' : b.window;
    outA.push({ key: `quota-${thr}`, text: `${thr === 10 ? '🔴' : '🟡'} **QuotaGuard** · Cota ${jan} **${g.name || g.models.slice(0, 3).join(', ')}**: restam **${Math.round(b.remaining * 100)}%** (renova ${when}). Se puder, use um modelo de outro grupo por enquanto.` });
  }
  if (outA.length) writeFileSync(f, JSON.stringify(done.slice(-200)));
  return outA;
}

function main() {
  const p = readStdin();
  if (!p.conversationId) return out({});
  const file = transcriptOf(p);
  if (!file) return out({});
  const dir = dataDir();
  const st = loadConv(dir, p.conversationId);
  advance(st, file);
  const alerts = decide(st, p);
  const model = /gemini|claude|gpt|opus|sonnet|haiku|flash/i.test(p.modelName || '') ? p.modelName : st.lastModel;
  alerts.push(...quotaAlerts(dir, model));
  saveConv(dir, p.conversationId, st);
  if (!alerts.length) return out({});
  const now = new Date().toISOString();
  appendFileSync(join(dir, 'alerts.jsonl'), alerts.map((a) => JSON.stringify({ t: now, conv: p.conversationId, kind: a.key.split('-')[0], text: a.text })).join('\n') + '\n');
  out({
    injectSteps: alerts.map((a) => ({
      systemMessage: { systemMessage: '', metadata: { user_markdown: a.text } },
    })),
  });
}

try { main(); } catch { out({}); }
