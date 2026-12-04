// QuotaGuard — ferramentas e regras. Este arquivo (e engine.mjs) é recarregado
// sozinho quando muda no disco; não precisa reiniciar o Antigravity.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function createHandler({ DATA, engineUrl, version }) {
  const { Engine, fmt, pct } = await import(engineUrl);
  const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
  const engine = new Engine(DATA);
  const APP_URI = 'ui://quotaguard/painel.html';
  const PERIODOS = ['hoje', 'semana', '7d', '30d', 'mes', 'tudo'];

  try { engine.scan(); } catch {}

  const periodoSchema = {
    type: 'object',
    properties: { periodo: { type: 'string', enum: PERIODOS, description: 'hoje | semana (desde segunda) | 7d | 30d | mes | tudo. Padrão: semana.' } },
  };

  const TOOLS = [
    {
      name: 'resumo',
      title: 'QuotaGuard',
      description: 'Mostra o consumo de tokens do Antigravity nesta máquina: total, por modelo, por categoria de tarefa e por projeto, e aponta desperdício (modelo pesado em tarefa leve, conversa inchada, retrabalho). Use quando o usuário perguntar quanto gastou, onde está gastando ou como economizar cota.',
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
      inputSchema: { type: 'object', properties: { importar_historico: { type: 'boolean' } } },
      _meta: { ui: { resourceUri: APP_URI, visibility: ['app'] } },
    },
  ];

  function textSummary(r) {
    const t = r.totals;
    const lines = [
      `QuotaGuard — período "${r.periodo}" (desde ${r.from ? new Date(r.from).toLocaleString('pt-BR') : 'o início'}; monitorando desde ${new Date(r.installedAt).toLocaleString('pt-BR')}${r.importHistory ? ', histórico anterior incluído' : ''}).`,
      `Total: ${fmt(t.tot)} tokens (${fmt(t.input)} input, ${fmt(t.cache)} cache, ${fmt(t.output)} output) em ${t.convs} conversas e ${t.calls} chamadas. Cache: ${pct(t.cache, t.input + t.cache)}.`,
      `Por modelo: ${r.byModel.slice(0, 5).map((m) => `${m.name} [${m.tier}] ${fmt(m.tot)} (${Math.round(m.pct * 100)}%)`).join('; ') || '—'}.`,
      `Por categoria: ${r.byCategory.slice(0, 6).map((m) => `${m.name} ${fmt(m.tot)} (${Math.round(m.pct * 100)}%)`).join('; ') || '—'}.`,
      `Desperdício: pesado em tarefa leve ${r.waste.heavyOnLight.convs} conv (${fmt(r.waste.heavyOnLight.tot)}); conversas inchadas ${r.waste.bloated.convs} (${fmt(r.waste.bloated.tot)}); retrabalho ${r.waste.rework.convs} conv.`,
    ];
    const link = (title, id) => id ? `[${String(title).replace(/[\[\]]/g, '')}](conversation://${id})` : title;
    if (r.alerts.length) lines.push('Alertas:', ...r.alerts.slice(0, 6).map((a) => `- ${a.title ? `${link(a.title, a.conv)}: ` : ''}${a.text}`));
    if (r.top.length) lines.push('Top conversas:', ...r.top.slice(0, 5).map((c) => `- ${link(c.title, c.id)} · ${fmt(c.tot)} · ${c.model} · ${c.cat}`));
    lines.push('O painel visual já está aberto para o usuário; responda em poucas linhas, sem repetir todos os números. Ao citar uma conversa, use o link markdown exatamente como acima (conversation://...), para o usuário poder clicar.');
    return lines.join('\n');
  }

  async function callTool(name, args = {}) {
    const periodo = PERIODOS.includes(args.periodo) ? args.periodo : 'semana';
    if (name === 'configurar') {
      if (typeof args.importar_historico === 'boolean') engine.setImportHistory(args.importar_historico);
      const r = await engine.report(periodo);
      return { content: [{ type: 'text', text: 'ok' }], structuredContent: r };
    }
    if (name === 'conversas') {
      const r = await engine.conversations({ ...args, periodo });
      return { content: [{ type: 'text', text: 'ok' }], structuredContent: r };
    }
    if (name === 'resumo' || name === 'dados') {
      const r = await engine.report(periodo);
      return { content: [{ type: 'text', text: name === 'resumo' ? textSummary(r) : 'ok' }], structuredContent: r };
    }
    throw Object.assign(new Error(`ferramenta desconhecida: ${name}`), { code: -32602 });
  }

  function appHtml() {
    const p = process.env.QUOTAGUARD_APP_HTML || join(ROOT, 'dist', 'painel.html');
    return existsSync(p) ? readFileSync(p, 'utf-8') : '<!doctype html><p>painel não compilado (rode npm run build)</p>';
  }

  async function handle(msg) {
    const { method, params = {} } = msg;
    switch (method) {
      case 'initialize':
        return {
          protocolVersion: params.protocolVersion || '2025-06-18',
          capabilities: { tools: { listChanged: false }, resources: { listChanged: false }, extensions: { 'io.modelcontextprotocol/ui': {} } },
          serverInfo: { name: 'quotaguard', title: 'QuotaGuard', version },
          instructions: 'QuotaGuard mede o consumo de tokens do Antigravity nesta máquina. Chame `resumo` quando o usuário perguntar sobre gasto, cota, tokens ou desperdício.',
        };
      case 'ping': return {};
      case 'tools/list': return { tools: TOOLS };
      case 'tools/call': return callTool(params.name, params.arguments || {});
      case 'resources/list':
        return { resources: [{ uri: APP_URI, name: 'Painel QuotaGuard', mimeType: 'text/html;profile=mcp-app' }] };
      case 'resources/templates/list': return { resourceTemplates: [] };
      case 'resources/read':
        if (params.uri !== APP_URI) throw Object.assign(new Error('recurso não encontrado'), { code: -32002 });
        return { contents: [{ uri: APP_URI, mimeType: 'text/html;profile=mcp-app', text: appHtml(), _meta: { ui: { prefersBorder: false } } }] };
      case 'prompts/list': return { prompts: [] };
      default:
        throw Object.assign(new Error(`método não suportado: ${method}`), { code: -32601 });
    }
  }

  return { handle, engine };
}
