// QuotaGuard — motor local.
// Lê os transcripts do Antigravity de forma incremental e guarda SÓ números
// (modelo, tokens, nomes de ferramentas, extensão/hash de arquivo). Nunca lê
// `content` nem `thinking`.
import { createHash } from 'node:crypto';
import {
  appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync, statSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, extname, join } from 'node:path';
import { formatModelName } from '../shared/i18n.mjs';

const ENGINE_VERSION = 2;
export const NO_PROJECT = '__none__'; // conversa sem pasta de projeto
const KEEP_DAYS = 60; // detalhe por etapa; mais antigo vira resumo diário // suba quando mudar a forma de classificar eventos
const READONLY_CMD = /^\s*(grep|rg|find|ls|cat|head|tail|wc|sed\s+-n|awk|tree|git\s+(log|show|diff|status|grep))\b/;
const BUILD_CMD = /\b(npm|npx|pnpm|yarn|node|esbuild|tsc|vite|flutter|dart|xcodebuild|gradle|pod|make|pytest|jest|vitest)\b/;
const EDIT_TOOLS = new Set(['edit_file', 'replace_file_content', 'write_file', 'write_to_file', 'multi_replace_file_content']);
const READ_TOOLS = new Set(['view_file', 'read_file', 'grep_search', 'list_dir', 'find_by_name', 'view_file_outline', 'view_code_item']);
const AGENT_TOOLS = new Set(['invoke_subagent', 'manage_subagents', 'send_message', 'swarm']);

export function appDataDir() {
  const env = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR;
  if (env && existsSync(join(env, 'brain'))) return env;
  return join(homedir(), '.gemini', 'antigravity');
}

export class Engine {
  constructor(dataDir) {
    this.dataDir = dataDir;
    mkdirSync(dataDir, { recursive: true });
    this.stateFile = join(dataDir, 'state.json');
    this.eventsFile = join(dataDir, 'events.jsonl');
    this.state = existsSync(this.stateFile) ? JSON.parse(readFileSync(this.stateFile, 'utf-8')) : {};
    // A data de instalação também fica fora do PLUGIN_DATA (~/.quotaguard/install.json):
    // o Antigravity apaga o PLUGIN_DATA quando o plugin some da lista, mesmo por um instante.
    const marker = readInstallMarker();
    const known = [this.state.installed_at, marker].filter(Boolean).sort()[0];
    this.state.installed_at = known || new Date().toISOString();
    if (marker !== this.state.installed_at) writeInstallMarker(this.state.installed_at);
    this.state.import_history ??= false;
    this.state.offsets ??= {};
    this.events = new Map(); // `${conv}:${step}` -> evento
    if (this.state.engine_version !== ENGINE_VERSION) {
      // regra de classificação mudou: relê tudo dos transcripts (installed_at é mantido)
      this.state.offsets = {};
      this.state.engine_version = ENGINE_VERSION;
      writeFileSync(this.eventsFile, '');
      writeFileSync(join(dataDir, 'rollup.jsonl'), '');
    }
    if (existsSync(this.eventsFile)) {
      for (const line of readFileSync(this.eventsFile, 'utf-8').split('\n')) {
        if (!line) continue;
        try { const e = JSON.parse(line); this.events.set(`${e.c}:${e.s}`, e); } catch {}
      }
    }
    this.rollupFile = join(dataDir, 'rollup.jsonl');
    this.rollups = new Map(); // `${conv}|${dia}|${modelo}` -> resumo do dia
    if (existsSync(this.rollupFile)) {
      for (const line of readFileSync(this.rollupFile, 'utf-8').split('\n')) {
        if (!line) continue;
        try { const r = JSON.parse(line); this.rollups.set(r.key, r); } catch {}
      }
    }
    this.meta = new Map();
    this.metaLoadedAt = 0;
    this.compact();
    this.saveState();
  }

  // Etapas com mais de KEEP_DAYS viram um resumo por (conversa, dia, modelo).
  // Totais, gráficos e rankings continuam exatos; só o detalhe por etapa sai.
  compact() {
    const today = localDay(new Date().toISOString());
    if (this.state.last_compact === today) return;
    const cutoff = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString();
    const old = [...this.events.values()].filter((e) => e.t < cutoff);
    this.state.last_compact = today;
    if (!old.length) return;
    for (const e of old) {
      const day = localDay(e.t);
      const key = `${e.c}|${day}|${e.m || '-'}`;
      let r = this.rollups.get(key);
      if (!r) {
        const noon = new Date(`${day}T12:00:00`).toISOString();
        r = { key, c: e.c, t: noon, m: e.m || undefined, n: 0, i: 0, o: 0, k: 0, tl: {}, x: {}, f: {} };
        this.rollups.set(key, r);
      }
      if (e.m) { r.n++; r.i += e.i; r.o += e.o; r.k += e.k; r.mx = Math.max(r.mx || 0, e.i + e.k); }
      for (const [a, v] of Object.entries(e.tl || {})) r.tl[a] = (r.tl[a] || 0) + v;
      for (const [a, v] of Object.entries(e.x || {})) r.x[a] = (r.x[a] || 0) + v;
      for (const h of e.f || []) r.f[h] = (r.f[h] || 0) + 1;
      this.events.delete(`${e.c}:${e.s}`);
    }
    const tmpR = this.rollupFile + '.tmp';
    writeFileSync(tmpR, [...this.rollups.values()].map((r) => JSON.stringify(r)).join('\n') + '\n');
    renameSync(tmpR, this.rollupFile);
    const tmpE = this.eventsFile + '.tmp';
    writeFileSync(tmpE, [...this.events.values()].map((e) => JSON.stringify(e)).join('\n') + (this.events.size ? '\n' : ''));
    renameSync(tmpE, this.eventsFile);
  }

  // Etapas detalhadas + resumos diários, no mesmo formato para o relatório.
  *allEvents() {
    yield* this.events.values();
    yield* this.rollups.values();
  }

  saveState() { writeFileSync(this.stateFile, JSON.stringify(this.state, null, 1)); }

  setImportHistory(v) { this.state.import_history = !!v; this.saveState(); }
  setLang(v) { this.state.lang = ['auto', 'en', 'pt'].includes(v) ? v : 'auto'; this.saveState(); }

  // ---------- coleta incremental ----------
  scan() {
    const brain = join(appDataDir(), 'brain');
    if (!existsSync(brain)) return 0;
    let added = 0;
    const fresh = [];
    for (const conv of readdirSync(brain)) {
      const f = join(brain, conv, '.system_generated', 'logs', 'transcript.jsonl');
      let st;
      try { st = statSync(f); } catch { continue; }
      const prev = this.state.offsets[f] || 0;
      const start = st.size < prev ? 0 : prev; // arquivo reescrito → relê
      if (st.size === start) continue;
      const len = st.size - start;
      const buf = Buffer.alloc(len);
      const fd = openSync(f, 'r');
      try { readSync(fd, buf, 0, len, start); } finally { closeSync(fd); }
      const lastNl = buf.lastIndexOf(0x0a);
      if (lastNl < 0) continue; // linha ainda incompleta
      const chunk = buf.subarray(0, lastNl + 1).toString('utf-8');
      this.state.offsets[f] = start + lastNl + 1;
      for (const line of chunk.split('\n')) {
        if (!line) continue;
        let d;
        try { d = JSON.parse(line); } catch { continue; }
        const e = toEvent(conv, d);
        if (!e) continue;
        const key = `${e.c}:${e.s}`;
        if (this.events.has(key)) continue;
        // etapa antiga já resumida (histórico relido do zero): não conta de novo
        if (this.rollups.has(`${e.c}|${localDay(e.t)}|${e.m || '-'}`)) continue;
        this.events.set(key, e);
        fresh.push(JSON.stringify(e));
        added++;
      }
    }
    if (fresh.length) appendFileSync(this.eventsFile, fresh.join('\n') + '\n');
    this.saveState();
    return added;
  }

  // títulos/projeto das conversas (somente leitura)
  loadMeta() {
    if (this.metaPromise && Date.now() - this.metaLoadedAt < 60_000) return this.metaPromise;
    this.metaLoadedAt = Date.now();
    this.metaPromise = this.#readMeta();
    return this.metaPromise;
  }

  async #readMeta() {
    const db = join(appDataDir(), 'conversation_summaries.db');
    if (!existsSync(db)) return;
    try {
      const { DatabaseSync } = await import('node:sqlite');
      const con = new DatabaseSync(db, { readOnly: true });
      const rows = con.prepare('select conversation_id, title, workspace_uris, parent_conversation_id from conversation_summaries').all();
      for (const r of rows) {
        let proj = '';
        try {
          const ws = String(r.workspace_uris || '');
          const m = ws.match(/file:\/\/[^"',\]\s]+/);
          if (m) proj = basename(decodeURIComponent(m[0].replace(/\/$/, '')));
        } catch {}
        this.meta.set(r.conversation_id, {
          title: r.title || '',
          proj: proj || '',
          sub: !!r.parent_conversation_id,
          parent: r.parent_conversation_id || '',
        });
      }
      con.close();
    } catch { /* sem sqlite: segue sem títulos */ }
  }

  // ---------- análise ----------
  async report(periodo = 'semana', opts = {}) {
    this.scan();
    await this.loadMeta();
    const since = periodStart(periodo);
    const floor = this.state.import_history ? '' : this.state.installed_at;
    const from = since > floor ? since : floor;

    this.compact();
    const convs = new Map();
    for (const e of this.allEvents()) {
      if (e.t < from) continue;
      let c = convs.get(e.c);
      if (!c) {
        c = { calls: 0, i: 0, o: 0, k: 0, maxCtx: 0, models: {}, tools: {}, exts: {}, files: {}, first: e.t, last: e.t };
        convs.set(e.c, c);
      }
      if (e.t < c.first) c.first = e.t;
      if (e.t > c.last) c.last = e.t;
      if (e.m) {
        c.calls += e.n || 1; c.i += e.i; c.o += e.o; c.k += e.k;
        c.maxCtx = Math.max(c.maxCtx, e.n ? (e.mx || 0) : e.i + e.k);
        c.models[e.m] = (c.models[e.m] || 0) + e.i + e.o + e.k;
      }
      for (const [k, v] of Object.entries(e.tl || {})) c.tools[k] = (c.tools[k] || 0) + v;
      for (const [k, v] of Object.entries(e.x || {})) c.exts[k] = (c.exts[k] || 0) + v;
      if (Array.isArray(e.f)) for (const h of e.f) c.files[h] = (c.files[h] || 0) + 1;
      else for (const [h, v] of Object.entries(e.f || {})) c.files[h] = (c.files[h] || 0) + v;
    }

    const rows = [];
    const byModel = {}, byTier = {}, byCat = {}, byProj = {}, byDay = {};
    let T = 0, I = 0, O = 0, K = 0, calls = 0;
    for (const e of this.allEvents()) {
      if (e.t < from || !e.m) continue;
      const day = localDay(e.t);
      byDay[day] = (byDay[day] || 0) + e.i + e.o + e.k;
    }
    for (const [cid, c] of convs) {
      if (!c.calls) continue;
      const tot = c.i + c.o + c.k;
      const model = Object.entries(c.models).sort((a, b) => b[1] - a[1])[0][0];
      const edits = c.tools.edit || 0;
      const nFiles = Object.keys(c.files).length;
      const complexity = (edits >= 8 || nFiles >= 4 || c.calls >= 40) ? 'heavy'
        : (edits >= 2 || c.calls >= 12 || (edits >= 1 && c.o >= 3000)) ? 'medium' : 'light';
      const m = this.meta.get(cid) || {};
      const pm = m.parent ? (this.meta.get(m.parent) || {}) : {};
      const r = {
        id: cid, title: m.title || '', proj: m.proj || pm.proj || '',
        sub: !!m.sub || !!m.parent, parent: m.parent || '', parentTitle: pm.title || '',
        model, tier: tierOf(model), cat: categoryOf(c.tools, c.exts), complexity,
        calls: c.calls, edits, tot, i: c.i, o: c.o, k: c.k, maxCtx: c.maxCtx,
        rework: nFiles ? Math.max(...Object.values(c.files)) : 0, last: c.last,
      };
      rows.push(r);
      T += tot; I += c.i; O += c.o; K += c.k; calls += c.calls;
      for (const [mm, v] of Object.entries(c.models)) {
        byModel[mm] = (byModel[mm] || 0) + v;
        byTier[tierOf(mm)] = (byTier[tierOf(mm)] || 0) + v;
      }
      byCat[r.cat] = (byCat[r.cat] || 0) + tot;
      byProj[r.proj || NO_PROJECT] = (byProj[r.proj || NO_PROJECT] || 0) + tot;
    }

    const sum = (a) => a.reduce((s, r) => s + r.tot, 0);
    const heavyOnLight = rows.filter((r) => r.tier === 'heavy' && r.complexity === 'light');
    const bloated = rows.filter((r) => r.maxCtx >= 150_000 || r.calls >= 80);
    const rework = rows.filter((r) => r.rework >= 6);
    const alerts = [];
    for (const r of bloated.sort((a, b) => b.tot - a.tot).slice(0, 5)) {
      alerts.push({ kind: 'inchada', level: 'alto', conv: r.id, title: r.title, sub: r.sub, parentTitle: r.parentTitle, tot: r.tot,
        vars: { ctx: fmt(r.maxCtx), calls: r.calls, share: pct(r.tot, T) } });
    }
    const directHeavy = heavyOnLight.filter((r) => !r.sub).sort((a, b) => b.tot - a.tot).slice(0, 5);
    for (const r of directHeavy) {
      alerts.push({ kind: 'pesado_leve', level: 'medio', conv: r.id, title: r.title, sub: false, parentTitle: '', tot: r.tot,
        vars: { model: formatModelName(r.model), calls: r.calls, edits: r.edits } });
    }
    // Agrupa subagentes leves usando modelo pesado por (pai, modelo) para evitar linhas repetidas de "(sem título)".
    const subGroups = new Map();
    for (const r of heavyOnLight.filter((x) => x.sub)) {
      const gk = `${r.parent || '__root__'}|${r.model}`;
      let g = subGroups.get(gk);
      if (!g) { g = []; subGroups.set(gk, g); }
      g.push(r);
    }
    for (const grp of [...subGroups.values()].sort((a, b) => sum(b) - sum(a)).slice(0, 3)) {
      const first = grp[0];
      if (grp.length === 1) {
        alerts.push({ kind: 'pesado_leve', level: 'medio', conv: first.id, title: first.title, sub: true, parentTitle: first.parentTitle, tot: first.tot,
          vars: { model: formatModelName(first.model), calls: first.calls, edits: first.edits } });
      } else {
        alerts.push({ kind: 'pesado_leve_group', level: 'medio', conv: first.id, title: first.title, sub: true, parentTitle: first.parentTitle, count: grp.length, tot: sum(grp),
          vars: { model: formatModelName(first.model), n: grp.length, calls: grp.reduce((s, x) => s + x.calls, 0), edits: grp.reduce((s, x) => s + x.edits, 0) } });
      }
    }
    for (const r of rework.sort((a, b) => b.rework - a.rework).slice(0, 5)) {
      alerts.push({ kind: 'retrabalho', level: 'medio', conv: r.id, title: r.title, sub: r.sub, parentTitle: r.parentTitle, tot: r.tot,
        vars: { n: r.rework } });
    }
    if (I + K > 0 && K / (I + K) < 0.5 && T > 1e6) {
      alerts.push({ kind: 'cache', level: 'baixo', vars: { share: pct(K, I + K) } });
    }

    // avisos que o hook mostrou durante as conversas
    const sent = [];
    const af = join(this.dataDir, 'alerts.jsonl');
    if (existsSync(af)) {
      for (const line of readFileSync(af, 'utf-8').split('\n')) {
        if (!line) continue;
        try {
          const a = JSON.parse(line);
          if (a.t >= from) {
            const m = this.meta.get(a.conv) || {};
            const pm = m.parent ? (this.meta.get(m.parent) || {}) : {};
            sent.push({ ...a, title: m.title || '', sub: !!m.sub || !!m.parent, parentTitle: pm.title || '' });
          }
        } catch {}
      }
    }

    // cota da conta (lida pelo sidecar) + parte desta máquina em cada ciclo
    const q = readQuota(this.dataDir);
    const weekAgo = new Date(Date.now() - 8 * 864e5).toISOString();
    const recent = q ? [...this.events.values()].filter((e) => e.m && e.t >= weekAgo) : [];
    const quota = q ? {
      t: q.t,
      groups: q.groups.map((g) => ({
        name: g.name, models: g.models,
        buckets: g.buckets.map((b) => {
          const span = b.window === 'weekly' ? 7 * 864e5 : b.window === '5h' ? 5 * 36e5 : 0;
          const start = b.reset && span ? new Date(Date.parse(b.reset) - span).toISOString() : null;
          const local = { noCache: 0, cache: 0, calls: 0 };
          if (start) {
            const names = new Set(g.models.map(baseModel));
            for (const e of recent) {
              if (!e.m || e.t < start || !names.has(baseModel(e.m))) continue;
              local.noCache += e.i + e.o; local.cache += e.k; local.calls++;
            }
          }
          return { ...b, start, local };
        }),
      })),
    } : null;

    const toList = (o) => Object.entries(o).map(([name, v]) => ({ name, tot: v, pct: T ? v / T : 0 })).sort((a, b) => b.tot - a.tot);
    return {
      periodo, from, installedAt: this.state.installed_at, importHistory: this.state.import_history,
      langChoice: this.state.lang || 'auto',
      plan: readPlan(this.dataDir),
      generatedAt: new Date().toISOString(),
      totals: { tot: T, input: I, output: O, cache: K, calls, convs: rows.length, cacheRatio: I + K ? K / (I + K) : 0 },
      byModel: toList(byModel).map((x) => ({ ...x, tier: tierOf(x.name) })),
      byTier: toList(byTier), byCategory: toList(byCat), byProject: toList(byProj),
      byDay: groupDays(byDay),
      waste: {
        heavyOnLight: { convs: heavyOnLight.length, tot: sum(heavyOnLight) },
        bloated: { convs: bloated.length, tot: sum(bloated) },
        rework: { convs: rework.length },
      },
      alerts,
      quota,
      sentAlerts: sent.reverse().slice(0, 20),
      top: rows.sort((a, b) => b.tot - a.tot).slice(0, 15),
      ...(opts.allRows ? { rows } : {}),
    };
  }
}

// ---------- lista paginada de conversas ----------
const ORDENS = {
  tokens: (a, b) => b.tot - a.tot,
  chamadas: (a, b) => b.calls - a.calls || b.tot - a.tot,
  recente: (a, b) => (b.last || '').localeCompare(a.last || ''),
  nome: (a, b) => a.title.localeCompare(b.title),
};

Engine.prototype.conversations = async function conversations(args = {}) {
  const { periodo = 'semana', categoria = '', modelo = '', projeto = '', peso = '', ordem = 'tokens', busca = '' } = args;
  const size = Math.min(100, Math.max(5, Number(args.tamanho) || 20));
  const r = await this.report(periodo, { allRows: true });
  const all = r.rows || [];
  const uniq = (a) => [...new Set(a.filter(Boolean))].sort((x, y) => x.localeCompare(y));
  const facets = { categorias: uniq(all.map((x) => x.cat)), modelos: uniq(all.map((x) => x.model)), projetos: uniq(all.map((x) => x.proj || NO_PROJECT)), pesos: ['light', 'medium', 'heavy'] };
  const q = String(busca).trim().toLowerCase();
  let rows = all.filter((x) => (!categoria || x.cat === categoria) && (!modelo || x.model === modelo)
    && (!projeto || (x.proj || NO_PROJECT) === projeto) && (!peso || x.tier === peso) && (!q || x.title.toLowerCase().includes(q)));
  rows = rows.sort(ORDENS[ordem] || ORDENS.tokens);
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(pages, Math.max(1, Number(args.pagina) || 1));
  return {
    periodo: r.periodo, total, page, pages, size, facets,
    filtros: { categoria, modelo, projeto, peso, ordem, busca },
    somaTokens: rows.reduce((a, x) => a + x.tot, 0),
    items: rows.slice((page - 1) * size, page * size),
  };
};

// ---------- helpers ----------
function toEvent(conv, d) {
  const hasModel = typeof d.model === 'string' && d.model;
  const calls = Array.isArray(d.tool_calls) ? d.tool_calls : [];
  if (!hasModel && !calls.length) return null;
  const e = { c: conv, s: d.step_index ?? d.created_at, t: d.created_at || new Date().toISOString() };
  if (hasModel) {
    e.m = d.model;
    e.i = d.input_tokens || 0; e.o = d.output_tokens || 0; e.k = d.cache_read_tokens || 0;
  }
  const tl = {}, x = {}, f = [];
  for (const tc of calls) {
    const n = String(tc?.name || '').trim();
    const a = tc?.args || {};
    if (EDIT_TOOLS.has(n)) {
      tl.edit = (tl.edit || 0) + 1;
      const p = String(a.Path || a.path || a.TargetFile || a.file_path || '').trim().replace(/^["']+|["']+$/g, '');
      if (p) {
        const ext = extname(String(p)).toLowerCase() || '(sem)';
        x[ext] = (x[ext] || 0) + 1;
        f.push(createHash('sha1').update(String(p)).digest('hex').slice(0, 10));
      }
    } else if (n === 'call_mcp_tool') {
      const s = JSON.stringify(a).slice(0, 300);
      if (/execute_sql|apply_migration|query/i.test(s)) tl.sql = (tl.sql || 0) + 1; else tl.mcp = (tl.mcp || 0) + 1;
    } else if (n === 'run_command') {
      const cmd = String(a.CommandLine || a.command || a.Command || '').trim().replace(/^["']+|["']+$/g, '');
      if (/\b(psql|supabase)\b/.test(cmd)) tl.sql = (tl.sql || 0) + 1;
      else if (READONLY_CMD.test(cmd)) tl.read = (tl.read || 0) + 1;
      else if (/\b(flutter|dart|xcodebuild|gradle|pod)\b/.test(cmd)) tl.mobilecmd = (tl.mobilecmd || 0) + 1;
      else if (BUILD_CMD.test(cmd)) tl.cmd = (tl.cmd || 0) + 1;
      else tl.othercmd = (tl.othercmd || 0) + 1;
    } else if (READ_TOOLS.has(n)) tl.read = (tl.read || 0) + 1;
    else if (AGENT_TOOLS.has(n)) tl.agents = (tl.agents || 0) + 1;
    else if (n === 'search_web' || n === 'read_url_content') tl.web = (tl.web || 0) + 1;
  }
  if (Object.keys(tl).length) e.tl = tl;
  if (Object.keys(x).length) e.x = x;
  if (f.length) e.f = f;
  return e;
}

// Peso pelo nível de esforço que vem no nome do modelo (low/medium/high/xhigh).
export function tierOf(m) {
  m = String(m).toLowerCase();
  if (/-(x?high)$/.test(m)) return 'heavy';
  if (/-low$/.test(m) || /flash|haiku/.test(m)) return 'light';
  return 'medium';
}

// "gemini-4-hydrogen-medium" / "Gemini 4 Hydrogen" / "Claude Opus 5.5" → "gemini 4 hydrogen" / "claude opus 5 5"
export const baseModel = (m) => String(m).toLowerCase()
  .replace(/-(tiered-)?(x?high|medium|low)$/, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Plano da conta (gravado pelo sidecar): só o nome comercial, ex.: "Google AI Ultra".
export function readPlan(dataDir) {
  try {
    const f = JSON.parse(readFileSync(join(dataDir, 'plan.json'), 'utf-8')).fields || {};
    const name = f['userStatus.userTier.description'] || null;
    return name ? { name, id: f['userStatus.userTier.id'] || null } : null;
  } catch { return null; }
}

const MARKER = join(homedir(), '.quotaguard', 'install.json');
function readInstallMarker() {
  try { return JSON.parse(readFileSync(MARKER, 'utf-8')).installed_at || null; } catch { return null; }
}
function writeInstallMarker(iso) {
  try { mkdirSync(join(homedir(), '.quotaguard'), { recursive: true }); writeFileSync(MARKER, JSON.stringify({ installed_at: iso })); } catch {}
}

export function readQuota(dataDir) {
  try { return JSON.parse(readFileSync(join(dataDir, 'quota_latest.json'), 'utf-8')); } catch { return null; }
}

export function groupOf(quota, model) {
  const b = baseModel(model);
  return (quota?.groups || []).find((g) => g.models.some((x) => baseModel(x) === b)) || null;
}

export function categoryOf(t, x) {
  const edits = t.edit || 0, sql = (t.sql || 0) + (x['.sql'] || 0);
  if (sql && sql >= edits) return 'sql';
  if (edits) {
    const dart = x['.dart'] || 0;
    const web = (x['.ts'] || 0) + (x['.tsx'] || 0) + (x['.js'] || 0) + (x['.jsx'] || 0) + (x['.css'] || 0) + (x['.html'] || 0);
    const docs = (x['.md'] || 0) + (x['.txt'] || 0);
    if (dart && dart >= web) return 'mobile';
    if (web) return 'web';
    if (docs >= edits / 2) return 'docs';
    return 'code';
  }
  if ((t.mobilecmd || 0) + (t.cmd || 0) > (t.read || 0)) return 'build';
  if (t.web) return 'research';
  if (t.read) return 'investigation';
  return 'chat';
}

// Até 31 dias: um ponto por dia. Mais que isso: um ponto por semana (segunda-feira).
function groupDays(byDay) {
  const days = Object.entries(byDay).sort();
  if (days.length <= 31) return days.map(([day, tot]) => ({ day, tot }));
  const weeks = {};
  for (const [day, tot] of days) {
    const d = new Date(`${day}T12:00:00`);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const k = localDay(d.toISOString());
    weeks[k] = (weeks[k] || 0) + tot;
  }
  return Object.entries(weeks).sort().map(([day, tot]) => ({ day, tot, week: true }));
}

function periodStart(p) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (p === 'hoje') return d.toISOString();
  if (p === 'semana') { const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return d.toISOString(); }
  if (p === '7d') { d.setDate(d.getDate() - 6); return d.toISOString(); }
  if (p === '30d') { d.setDate(d.getDate() - 29); return d.toISOString(); }
  if (p === 'mes') { d.setDate(1); return d.toISOString(); }
  return '';
}

function localDay(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const fmt = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n);
export const pct = (a, b) => b ? `${Math.round((a / b) * 100)}%` : '0%';
