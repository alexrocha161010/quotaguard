// QuotaGuard — ferramentas e regras. Este arquivo (e engine.mjs) é recarregado
// sozinho quando muda no disco; não precisa reiniciar o Antigravity.
import { appendFileSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Importa sempre a versão do disco (hot reload também para i18n/lang/update).
const fresh = (f) => import(pathToFileURL(f).href + `?v=${(() => { try { return statSync(f).mtimeMs; } catch { return 0; } })()}`);

export async function createHandler({ DATA, engineUrl, version }) {
  const { Engine, fmt, pct, NO_PROJECT } = await import(engineUrl);
  const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
  const { t, formatModelName } = await fresh(join(ROOT, 'shared', 'i18n.mjs'));
  const { resolveLang } = await fresh(join(ROOT, 'shared', 'lang.mjs'));
  const upd = await fresh(join(ROOT, 'server', 'update.mjs'));
  const cloud = await fresh(join(ROOT, 'server', 'cloud.mjs'));
  const langOf = () => resolveLang(DATA, engine.state.lang || 'auto');
  const engine = new Engine(DATA);
  // URI muda a cada build do painel: o Antigravity guarda o HTML por URI e não buscava o novo após atualizar.
  const appPath = () => process.env.QUOTAGUARD_APP_HTML || join(ROOT, 'dist', 'painel.html');
  const appUri = () => { let m = 0; try { m = Math.round(statSync(appPath()).mtimeMs); } catch {} return `ui://quotaguard/painel-${m.toString(36)}.html`; };
  const APP_URI = appUri();
  const PERIODOS = ['hoje', 'semana', '7d', '30d', 'mes', 'tudo'];

  try { engine.scan(); } catch {}

  const periodoSchema = {
    type: 'object',
    properties: { periodo: { type: 'string', enum: PERIODOS, description: 'hoje (today) | semana (this week, since Monday) | 7d | 30d | mes (this month) | tudo (all). Default: semana.' } },
  };

  const TOOLS = [
    {
      name: 'resumo',
      title: 'QuotaGuard',
      description: 'Shows Antigravity token usage on this machine: total, by model, by task category and by project, and points out waste (heavy model on light task, bloated conversation, rework), plus account quota left. Use when the user asks how much they spent, where tokens are going, quota left or how to save quota.',
      inputSchema: periodoSchema,
      _meta: {
        ui: { resourceUri: APP_URI },
        'ui/resourceUri': APP_URI,
        'com.google.antigravity/ui': { entrypoints: [{ type: 'aux_pane', title: 'QuotaGuard' }, { type: 'global', title: 'QuotaGuard' }] },
      },
    },
    {
      name: 'dados',
      description: 'Uso interno do painel QuotaGuard.',
      inputSchema: periodoSchema,
      _meta: { ui: { resourceUri: APP_URI, visibility: ['app'] } },
    },
    {
      name: 'conversas',
      description: 'Uso interno do painel QuotaGuard (lista paginada).',
      inputSchema: { type: 'object', properties: {
        periodo: { type: 'string', enum: PERIODOS }, pagina: { type: 'integer' }, tamanho: { type: 'integer' },
        categoria: { type: 'string' }, modelo: { type: 'string' }, projeto: { type: 'string' }, peso: { type: 'string' },
        ordem: { type: 'string', enum: ['tokens', 'chamadas', 'recente', 'nome'] }, busca: { type: 'string' },
      } },
      _meta: { ui: { resourceUri: APP_URI, visibility: ['app'] } },
    },
    {
      name: 'configurar',
      description: 'Uso interno do painel QuotaGuard.',
      inputSchema: { type: 'object', properties: { importar_historico: { type: 'boolean' }, idioma: { type: 'string', enum: ['auto', 'en', 'pt'] } } },
      _meta: { ui: { resourceUri: APP_URI, visibility: ['app'] } },
    },
    {
      name: 'nuvem',
      description: 'Uso interno do painel QuotaGuard (conectar a um grupo do QuotaVisor).',
      inputSchema: { type: 'object', properties: { acao: { type: 'string', enum: ['conectar', 'desconectar', 'sincronizar'] }, chave: { type: 'string' } } },
      _meta: { ui: { resourceUri: APP_URI, visibility: ['app'] } },
    },
    {
      name: 'atualizar',
      description: 'Uso interno do painel QuotaGuard (checar/aplicar atualização).',
      inputSchema: { type: 'object', properties: { acao: { type: 'string', enum: ['checar', 'aplicar'] } } },
      _meta: { ui: { resourceUri: APP_URI, visibility: ['app'] } },
    },
  ];

  function textSummary(r, L) {
    const T = (k, v) => t(L, k, v);
    const tot = r.totals;
    const when = (iso) => new Date(iso).toLocaleString(T('locale'));
    const name = (x) => x === NO_PROJECT ? T('noProject') : x;
    const lines = [
      T('ai_head', { p: T(`p_${r.periodo}`), from: r.from ? when(r.from) : T('ai_start'), inst: when(r.installedAt), hist: r.importHistory ? T('ai_hist') : '' }),
      T('ai_total', { tot: fmt(tot.tot), i: fmt(tot.input), k: fmt(tot.cache), o: fmt(tot.output), convs: tot.convs, calls: tot.calls, cache: pct(tot.cache, tot.input + tot.cache) }),
      T('ai_byModel', { x: r.byModel.slice(0, 5).map((m) => `${formatModelName(m.name)} [${T(`tier_${m.tier}`)}] ${fmt(m.tot)} (${Math.round(m.pct * 100)}%)`).join('; ') || '—' }),
      T('ai_byCat', { x: r.byCategory.slice(0, 6).map((m) => `${T(`cat_${m.name}`)} ${fmt(m.tot)} (${Math.round(m.pct * 100)}%)`).join('; ') || '—' }),
      T('ai_waste', { hl: r.waste.heavyOnLight.convs, hlt: fmt(r.waste.heavyOnLight.tot), b: r.waste.bloated.convs, bt: fmt(r.waste.bloated.tot), r: r.waste.rework.convs }),
    ];
    if (r.quota?.groups?.length) {
      lines.push(r.quota.groups.map((g) => `${g.name}: ${g.buckets.map((b) => `${T(`w_${b.window}`)} ${b.remaining == null ? '—' : T('left', { p: Math.round(b.remaining * 100) })}`).join(', ')}`).join(' | '));
    }
    const link = (title, id, extra) => {
      const x = title || (extra?.count > 1
        ? (extra.parentTitle ? T('subagentsOfGroup', { n: extra.count, parent: extra.parentTitle }) : T('subagentsGroup', { n: extra.count }))
        : (extra?.sub && extra?.parentTitle ? T('subagentOf', { parent: extra.parentTitle }) : T('untitled')));
      return id ? `[${String(x).replace(/[\[\]]/g, '')}](conversation://${id})` : x;
    };
    if (r.alerts.length) lines.push(T('ai_alerts'), ...r.alerts.slice(0, 6).map((a) => `- ${a.conv ? `${link(a.title, a.conv, a)}: ` : ''}${T(`alert_${a.kind}`, a.vars)}`));
    if (r.top.length) lines.push(T('ai_top'), ...r.top.slice(0, 5).map((c) => `- ${link(c.title, c.id, c)} · ${fmt(c.tot)} · ${formatModelName(c.model)} · ${T(`cat_${c.cat}`)}`));
    lines.push(T('ai_tail'));
    return lines.join('\n');
  }

  // Relatório + idioma resolvido + estado de atualização (tudo que o painel precisa).
  async function full(periodo) {
    const r = await engine.report(periodo);
    r.lang = langOf();
    r.update = upd.status(DATA, ROOT);
    r.cloud = cloud.status(DATA);
    r.group = r.cloud.connected ? await cloud.groupSummary(DATA, { periodo, since: r.from }).catch(() => null) : null;
    return r;
  }

  async function callTool(name, args = {}) {
    const periodo = PERIODOS.includes(args.periodo) ? args.periodo : 'semana';
    if (name === 'configurar') {
      if (typeof args.importar_historico === 'boolean') engine.setImportHistory(args.importar_historico);
      if (typeof args.idioma === 'string') engine.setLang(args.idioma);
      return { content: [{ type: 'text', text: 'ok' }], structuredContent: await full(periodo) };
    }
    if (name === 'nuvem') {
      let res = { ok: true };
      if (args.acao === 'conectar') {
        res = await cloud.connect(args.chave, { dataDir: DATA });
        if (res.ok) await cloud.sync(engine, DATA, { force: true, log: cloudLog });
      } else if (args.acao === 'desconectar') res = cloud.disconnect(DATA);
      else if (args.acao === 'sincronizar') { engine.scan(); res = await cloud.sync(engine, DATA, { force: true, log: cloudLog }); }
      const r = await full(periodo);
      r.cloudResult = res;
      return { content: [{ type: 'text', text: 'ok' }], structuredContent: r };
    }
    if (name === 'atualizar') {
      if (args.acao === 'aplicar') {
        const res = await upd.apply(DATA, ROOT);
        const r = await full(periodo);
        r.updateResult = res;
        return { content: [{ type: 'text', text: 'ok' }], structuredContent: r };
      }
      await upd.checkNow(DATA);
      return { content: [{ type: 'text', text: 'ok' }], structuredContent: await full(periodo) };
    }
    if (name === 'conversas') {
      const r = await engine.conversations({ ...args, periodo });
      r.lang = langOf();
      return { content: [{ type: 'text', text: 'ok' }], structuredContent: r };
    }
    if (name === 'resumo' || name === 'dados') {
      const r = await full(periodo);
      return { content: [{ type: 'text', text: name === 'resumo' ? textSummary(r, r.lang) : 'ok' }], structuredContent: r };
    }
    throw Object.assign(new Error(`ferramenta desconhecida: ${name}`), { code: -32602 });
  }

  function appHtml() {
    const p = appPath();
    return existsSync(p) ? readFileSync(p, 'utf-8') : '<!doctype html><p>panel not built (run npm run build)</p>';
  }

  async function handle(msg) {
    const { method, params = {} } = msg;
    // Painel novo no disco (atualização): avisa o host para reler ferramentas/recursos.
    if (globalThis.__qgUri && globalThis.__qgUri !== APP_URI) {
      for (const m of ['notifications/tools/list_changed', 'notifications/resources/list_changed']) process.stdout.write(JSON.stringify({ jsonrpc: '2.0', method: m }) + '\n');
    }
    globalThis.__qgUri = APP_URI;
    switch (method) {
      case 'initialize':
        return {
          protocolVersion: params.protocolVersion || '2025-06-18',
          capabilities: { tools: { listChanged: true }, resources: { listChanged: true }, extensions: { 'io.modelcontextprotocol/ui': {} } },
          serverInfo: { name: 'quotaguard', title: 'QuotaGuard', version },
          instructions: 'QuotaGuard measures Antigravity token usage on this machine. Call `resumo` when the user asks about spending, quota, tokens or waste.',
        };
      case 'ping': return {};
      case 'tools/list': return { tools: TOOLS };
      case 'tools/call': return callTool(params.name, params.arguments || {});
      case 'resources/list':
        return { resources: [{ uri: APP_URI, name: 'Painel QuotaGuard', mimeType: 'text/html;profile=mcp-app' }] };
      case 'resources/templates/list': return { resourceTemplates: [] };
      case 'resources/read':
        if (!/^ui:\/\/quotaguard\/painel(-[a-z0-9]+)?\.html$/.test(String(params.uri))) throw Object.assign(new Error('recurso não encontrado'), { code: -32002 });
        return { contents: [{ uri: params.uri, mimeType: 'text/html;profile=mcp-app', text: appHtml(), _meta: { ui: { prefersBorder: false } } }] };
      case 'prompts/list': return { prompts: [] };
      default:
        throw Object.assign(new Error(`método não suportado: ${method}`), { code: -32601 });
    }
  }

  // Envio para o grupo (QuotaVisor): o servidor chama a cada minuto; o módulo decide quando enviar.
  function cloudLog(m) { try { appendFileSync(join(DATA, 'cloud.log'), `${new Date().toISOString()} ${m}\n`); } catch {} }
  // Atualização automática: o servidor chama isto a cada minuto. A checagem de versão é de hora em hora
  // (cache do update.mjs); havendo versão nova, instala sozinho. Falhou? tenta de novo em 6 h.
  // Clone git (modo dev) não se atualiza sozinho. Desligar: QUOTAGUARD_NO_AUTOUPDATE=1.
  let autoBusy = false;
  async function autoUpdate() {
    if (autoBusy || process.env.QUOTAGUARD_NO_AUTOUPDATE) return;
    const s = upd.status(DATA, ROOT);
    if (!s.available || s.dev) return;
    const f = join(DATA, 'auto_update.json');
    let a = {};
    try { a = JSON.parse(readFileSync(f, 'utf-8')); } catch {}
    if (a.v === s.latest && Date.now() - (a.t || 0) < 6 * 36e5) return;
    autoBusy = true;
    try {
      writeFileSync(f, JSON.stringify({ v: s.latest, t: Date.now() }));
      const r = await upd.apply(DATA, ROOT);
      writeFileSync(f, JSON.stringify({ v: s.latest, t: Date.now(), ok: true, from: r.before, to: r.after }));
      cloudLog(`atualização automática ${r.before} → ${r.after}`);
    } catch (e) {
      writeFileSync(f, JSON.stringify({ v: s.latest, t: Date.now(), ok: false, error: String(e?.message || e).slice(0, 200) }));
      cloudLog(`atualização automática falhou: ${e?.message || e}`);
    } finally { autoBusy = false; }
  }
  const cloudTick = () => Promise.all([
    cloud.sync(engine, DATA, { log: cloudLog }).catch(() => {}),
    autoUpdate().catch(() => {}),
  ]);

  return { handle, engine, cloudTick };
}
