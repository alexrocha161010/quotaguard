// QuotaGuard — textos em todos os idiomas (painel, avisos, notificações, resumo para a IA).
// Novo idioma: copie o bloco `en`, traduza e adicione em LANGS. Chaves faltando caem no inglês.
// Sem dependências de Node: este arquivo também vai embutido no painel.

const en = {
  locale: 'en-US',
  // períodos
  p_hoje: 'Today', p_semana: 'This week', p_7d: '7 days', p_30d: '30 days', p_mes: 'This month', p_tudo: 'All',
  // geral
  loading: 'Loading…', reading: 'Reading your usage…', noData: 'No data.',
  showLess: 'show less', more: '+ {n} more', seeConvs: 'See conversations: {x}', weekOf: 'week of ',
  untitled: '(untitled)', noProject: 'no project', all: 'All',
  subagentLabel: 'subagent', subagentOf: 'Subagent of "{parent}"',
  subagentsGroup: '{n}× untitled subagents', subagentsOfGroup: '{n}× subagents of "{parent}"',
  monitoringSince: 'Monitoring since {d}', histIncluded: ' · earlier history included', updatedAt: ' · updated at {t}',
  planTitle: 'Plan of the account signed in to Antigravity',
  // KPIs
  kpiTokens: 'tokens in period', kpiNoCache: 'uncached (input + output)', kpiCache: 'of context came from cache',
  kpiConvs: 'conversations · {n} calls',
  emptyPeriod: 'No usage recorded in this period since install.', seeHistory: 'Also show history from before install',
  // cota
  quotaTitle: 'Account quota', w_weekly: 'Weekly', w_5h: '5 hours', pill_weekly: 'week', pill_5h: '5h',
  collapse: 'Collapse', seeDetails: 'See details', chevCollapse: '▾ collapse', chevDetails: '▸ details',
  quotaReadAt: 'Read from Antigravity at {t} · % = how much is left.', left: '{p}% left',
  quotaStale: 'Quota has not updated recently (Antigravity local API idle or changed).',
  quotaUnavailable: 'Account quota unavailable yet (waiting for Antigravity local API).',
  renews: 'renews {when} · this machine this cycle: <b>{n}</b> uncached ({c} calls)',
  quotaShared: 'Quota belongs to the whole account (everyone who uses it). Only this machine\'s share is shown here; with everyone on QuotaGuard you can compare shares.',
  // seções
  cl_others: '+{n} other account(s) linked', cl_pausedTag: 'sending paused',
  cl_paused: 'You are now using {email}, which is not linked to a group. Nothing from this account is sent, so families don\'t get mixed up ({n} other account(s) of this machine keep their own group). Paste this account\'s group key to link it.',
  gm_title: 'Group members · {g}', gm_cycle: 'weekly cycle {from} → {to}', gm_days: 'last {n} days', gm_24h: 'last 24h', gm_since: 'since {from}', gm_you: 'you', gm_last: 'last use {d}', gm_err: 'Could not read the group ({e}).',
  offenders: 'Top offenders', offOthers: 'Other findings', kpiFlagged: 'in flagged conversations ({n})', sentToggle: 'Alerts shown during conversations ({n})',
  off_inchada: 'Bloated', off_retrabalho: 'Rework {n}x', off_pesado_leve: 'Heavy model', off_pesado_leve_group: 'Heavy subagents',
  savings: 'Where you can save', nothingUnusual: 'Nothing unusual in this period. 👍',
  alertsShown: 'Alerts shown during conversations',
  byModel: 'By model', byTask: 'By task type', byWeek: 'By week', byDay: 'By day', byWeight: 'By model weight', byProject: 'By project',
  footerPrivacy: 'Only numbers are read from your history (model, tokens, tool names). Conversation text is never read.',
  includeHistory: 'include history from before install', language: 'Language', langAuto: 'Automatic',
  // tabela / lista
  c_conv: 'Conversation', c_model: 'Model', c_task: 'Task', c_complexity: 'Complexity', c_calls: 'Calls', c_tokens: 'Tokens',
  topConvs: 'Conversations that used the most', seeAll: 'See all ({n}) →', noConvs: 'No conversations in this period.',
  allConvs: 'All conversations', listMeta: '· {n} in period · {t} tokens', back: '← Back to summary',
  search: 'Search by title…', fTask: 'Task', fModel: 'Model', fProject: 'Project', fWeight: 'Weight', sort: 'Sort',
  sortTokens: 'Most tokens', sortCalls: 'Most calls', sortRecent: 'Most recent', sortName: 'Name',
  clearFilters: 'clear filters', noMatch: 'No conversations match these filters.',
  prev: '‹ Previous', next: 'Next ›', pageOf: 'Page <b>{p}</b> of {n}',
  // detalhe da conversa
  convFallback: '(conversation)', close: 'Close', lastActivity: '{proj} · last activity {d}',
  mainModel: 'Main model', taskType: 'Task type', complexity: 'Complexity', modelCalls: 'Model calls',
  tokensTotal: 'Tokens (total)', noCacheRow: 'Uncached (input + output)', cacheRow: 'Cache', cacheOfCtx: '({p} of context)',
  maxCtx: 'Largest context in one call', fileEdits: 'File edits', oneFileEdited: '· one file edited {n}x',
  noDetails: 'No details for this conversation in the selected period.', alertsInConv: 'Alerts in this conversation',
  howToOpen: 'To open the conversation, find its title in the sidebar, or ask in chat "how much did I spend?": names become links there.',
  copyHandoff: 'Copy summary for new chat', handoffCopied: 'Summary copied! Paste it into a new conversation.',
  handoffTemplate: 'Context handoff from "{title}" ({proj}):\n- Task focus: {cat}\n- Previous thread stats: {calls} calls, max context {ctx}\n\nContinuing cleanly in a new conversation. Next step: ',
  // classificações
  tier_light: 'Light', tier_medium: 'Medium', tier_heavy: 'Heavy',
  cx_light: 'Light', cx_medium: 'Medium', cx_heavy: 'Heavy',
  cat_sql: 'SQL / Database', cat_mobile: 'Mobile code', cat_web: 'Web code', cat_docs: 'Docs / Text', cat_code: 'Code (other)',
  cat_build: 'Build / Debug', cat_research: 'Web research', cat_investigation: 'Investigation', cat_chat: 'Chat / Question',
  // alertas do relatório
  alert_inchada: 'Bloated conversation: context reached {ctx} over {calls} calls ({share} of the period). Starting a new conversation would have been cheaper.',
  alert_pesado_leve: 'Heavy model ({model}) on a light task ({calls} calls, {edits} edits). A medium model would do.',
  alert_pesado_leve_group: 'Heavy model ({model}) used in {n} light subagent runs ({calls} calls, {edits} edits). A medium or light model would do.',
  alert_retrabalho: 'Rework: the same file was edited {n}x in this conversation.',
  alert_cache: 'Only {share} of context came from cache. Short conversations and switching models midway break the cache.',
  // grupo (QuotaVisor)
  cl_title: 'Connect to a group', cl_tag: 'QuotaVisor',
  cl_pitch: 'Share an AI plan with your team and see who uses the quota. Create a group at QuotaVisor, open Collector keys, generate a key and paste it here.',
  cl_open: 'Open QuotaVisor', cl_ph: 'qg_… key', cl_connect: 'Connect', cl_connecting: 'Connecting…',
  cl_on: 'Connected to a QuotaVisor group', cl_key: 'key {k}…', cl_sent: 'sent {t}', cl_never: 'nothing sent yet',
  cl_sync: 'Send now', cl_off: 'Disconnect', cl_confirm_off: 'Disconnect from the group? This machine stops sending usage.',
  cl_sends: 'Sends only numbers every 3 min: tokens, model, task type, time and quota %. Never prompts, code or file names.',
  cl_err_invalid_format: 'That does not look like a collector key (it starts with qg_ or qvg_).',
  cl_err_email_required: 'Waiting for your Antigravity account email (try again in 1 minute).',
  cl_err_email_not_invited: 'This email has not been invited to the group yet. Ask the group owner to invite your email.',
  cl_err_invalid_token: 'The key was refused. It may have been revoked: generate a new one in QuotaVisor.',
  cl_err_offline: 'Could not reach QuotaVisor. Check the connection and try again.', cl_err_server: 'QuotaVisor did not accept the request. Try again in a minute.',
  cl_err_retry: 'Could not send now; it will retry by itself.', cl_ok: 'Connected! Usage shows up in the group in a few minutes.', cl_synced: 'Sent.',
  cl_revoked: 'The key stopped working (revoked or removed from the group). Paste a new key to reconnect.',
  cl_offline: 'Last send failed; retrying by itself.',
  // atualização
  updateAvailable: 'New version {v} available', updateBtn: 'Update', updating: 'Updating…',
  updated: 'Updated to {v}. Close and reopen this panel to load it.', reopenPanel: 'Version {v} is installed. Close and reopen this panel to see it (if it stays the same, restart Antigravity).', updateFailed: 'Update failed: {e}',
  checkUpdates: 'check for updates', checking: 'checking…', upToDate: 'You are on the latest version ({v}).',
  updateOffline: 'Could not reach GitHub to check for updates.',
  // avisos na conversa (hook) — markdown
  hook_ctx300: '🔴 **QuotaGuard** · This conversation now sends **{ctx} tokens of context on every call** ({calls} calls so far). Each new message here is expensive. If you can, ask for a summary and continue in a **new conversation**.',
  hook_ctx150: '🟡 **QuotaGuard** · This conversation passed **{ctx} tokens of context** per call ({calls} calls). If the topic changed, a **new conversation** is much cheaper.',
  hook_heavyShort: '🟡 **QuotaGuard** · Short message on a **heavy** model ({model}). For quick questions, a medium or light model works and saves quota.',
  hook_rework: '🟡 **QuotaGuard** · The file **{file}** was edited **{n}x** in this conversation. Worth pausing to review the plan and give a more precise instruction before continuing.',
  hook_quota: '{icon} **QuotaGuard** · {win} quota for **{group}**: **{p}%** left (renews {when}). If you can, use a model from another group for now.',
  hw_weekly: 'Weekly', hw_5h: '5-hour',
  // notificação do sistema
  notify_low: '{group}: {win} quota at {p}% left · renews {when}', nw_weekly: 'weekly', nw_5h: '5-hour',
  // resumo para a IA (ferramenta `resumo`)
  ai_head: 'QuotaGuard — period "{p}" (since {from}; monitoring since {inst}{hist}).', ai_start: 'the beginning', ai_hist: ', earlier history included',
  ai_total: 'Total: {tot} tokens ({i} input, {k} cache, {o} output) in {convs} conversations and {calls} calls. Cache: {cache}.',
  ai_byModel: 'By model: {x}.', ai_byCat: 'By category: {x}.',
  ai_waste: 'Waste: heavy model on light task {hl} conv ({hlt}); bloated conversations {b} ({bt}); rework {r} conv.',
  ai_alerts: 'Alerts:', ai_top: 'Top conversations:',
  ai_tail: 'The visual panel is already open for the user; answer in a few lines without repeating every number, in the user\'s language. When citing a conversation, use the markdown link exactly as above (conversation://...) so the user can click it.',
};

const pt = {
  locale: 'pt-BR',
  p_hoje: 'Hoje', p_semana: 'Semana', p_7d: '7 dias', p_30d: '30 dias', p_mes: 'Mês', p_tudo: 'Tudo',
  loading: 'Carregando…', reading: 'Lendo seu consumo…', noData: 'Sem dados.',
  showLess: 'mostrar menos', more: '+ {n} mais', seeConvs: 'Ver conversas: {x}', weekOf: 'semana de ',
  untitled: '(sem título)', noProject: 'sem projeto', all: 'Todos',
  subagentLabel: 'subagente', subagentOf: 'Subagente de "{parent}"',
  subagentsGroup: '{n}× subagentes sem título', subagentsOfGroup: '{n}× subagentes de "{parent}"',
  monitoringSince: 'Monitorando desde {d}', histIncluded: ' · histórico anterior incluído', updatedAt: ' · atualizado às {t}',
  planTitle: 'Plano da conta logada no Antigravity',
  kpiTokens: 'tokens no período', kpiNoCache: 'sem cache (input + output)', kpiCache: 'do contexto veio de cache',
  kpiConvs: 'conversas · {n} chamadas',
  emptyPeriod: 'Nenhum consumo registrado neste período desde a instalação.', seeHistory: 'Ver também o histórico anterior à instalação',
  quotaTitle: 'Cota da conta', w_weekly: 'Semanal', w_5h: '5 horas', pill_weekly: 'semana', pill_5h: '5h',
  collapse: 'Recolher', seeDetails: 'Ver detalhes', chevCollapse: '▾ recolher', chevDetails: '▸ detalhes',
  quotaReadAt: 'Lida do Antigravity às {t} · % = quanto ainda resta.', left: 'restam {p}%',
  quotaStale: 'Cota não atualizada recentemente (API local do Antigravity ociosa ou alterada).',
  quotaUnavailable: 'Cota da conta ainda indisponível (aguardando API local do Antigravity).',
  renews: 'renova {when} · esta máquina neste ciclo: <b>{n}</b> sem cache ({c} chamadas)',
  quotaShared: 'A cota é da conta inteira (todas as pessoas que usam). Aqui aparece só a parte desta máquina; com todos usando o QuotaGuard, dá para comparar as partes.',
  cl_others: '+{n} outra(s) conta(s) ligada(s)', cl_pausedTag: 'envio pausado',
  cl_paused: 'Você está usando a conta {email}, que não está ligada a um grupo. Nada desta conta é enviado, para não misturar famílias ({n} outra(s) conta(s) desta máquina seguem no grupo delas). Cole a chave do grupo desta conta para ligá-la.',
  gm_title: 'Membros do grupo · {g}', gm_cycle: 'ciclo semanal {from} → {to}', gm_days: 'últimos {n} dias', gm_24h: 'últimas 24h', gm_since: 'desde {from}', gm_you: 'você', gm_last: 'último uso {d}', gm_err: 'Não deu para ler o grupo ({e}).',
  offenders: 'Maiores ofensores', offOthers: 'Outros pontos', kpiFlagged: 'em conversas com alerta ({n})', sentToggle: 'Avisos mostrados durante as conversas ({n})',
  off_inchada: 'Inchada', off_retrabalho: 'Retrabalho {n}x', off_pesado_leve: 'Modelo pesado', off_pesado_leve_group: 'Subagentes pesados',
  savings: 'Onde dá para economizar', nothingUnusual: 'Nada fora do normal neste período. 👍',
  alertsShown: 'Avisos mostrados durante as conversas',
  byModel: 'Por modelo', byTask: 'Por tipo de tarefa', byWeek: 'Por semana', byDay: 'Por dia', byWeight: 'Por peso do modelo', byProject: 'Por projeto',
  footerPrivacy: 'Só números saem dos seus históricos (modelo, tokens, nome das ferramentas). O texto das conversas nunca é lido.',
  includeHistory: 'incluir histórico anterior à instalação', language: 'Idioma', langAuto: 'Automático',
  c_conv: 'Conversa', c_model: 'Modelo', c_task: 'Tarefa', c_complexity: 'Complexidade', c_calls: 'Chamadas', c_tokens: 'Tokens',
  topConvs: 'Conversas que mais gastaram', seeAll: 'Ver todas ({n}) →', noConvs: 'Sem conversas no período.',
  allConvs: 'Todas as conversas', listMeta: '· {n} no período · {t} tokens', back: '← Voltar ao resumo',
  search: 'Buscar pelo título…', fTask: 'Tarefa', fModel: 'Modelo', fProject: 'Projeto', fWeight: 'Peso', sort: 'Ordenar',
  sortTokens: 'Mais tokens', sortCalls: 'Mais chamadas', sortRecent: 'Mais recentes', sortName: 'Nome',
  clearFilters: 'limpar filtros', noMatch: 'Nenhuma conversa com esses filtros.',
  prev: '‹ Anterior', next: 'Próxima ›', pageOf: 'Página <b>{p}</b> de {n}',
  convFallback: '(conversa)', close: 'Fechar', lastActivity: '{proj} · última atividade {d}',
  mainModel: 'Modelo principal', taskType: 'Tipo de tarefa', complexity: 'Complexidade', modelCalls: 'Chamadas ao modelo',
  tokensTotal: 'Tokens (total)', noCacheRow: 'Sem cache (input + output)', cacheRow: 'Cache', cacheOfCtx: '({p} do contexto)',
  maxCtx: 'Maior contexto numa chamada', fileEdits: 'Edições de arquivo', oneFileEdited: '· um arquivo editado {n}x',
  noDetails: 'Sem detalhes desta conversa no período selecionado.', alertsInConv: 'Avisos nesta conversa',
  howToOpen: 'Para abrir a conversa, procure pelo título na barra lateral, ou pergunte no chat "quanto gastei?": lá os nomes viram links.',
  copyHandoff: 'Copiar resumo para nova conversa', handoffCopied: 'Resumo copiado! Cole em uma conversa nova.',
  handoffTemplate: 'Retomada de contexto de "{title}" ({proj}):\n- Foco / tarefa: {cat}\n- Histórico anterior: {calls} chamadas, contexto máx. {ctx}\n\nContinuando em conversa nova e limpa. Próximo passo: ',
  tier_light: 'Leve', tier_medium: 'Médio', tier_heavy: 'Pesado',
  cx_light: 'Leve', cx_medium: 'Média', cx_heavy: 'Pesada',
  cat_sql: 'SQL / Banco', cat_mobile: 'Código Mobile', cat_web: 'Código Web', cat_docs: 'Docs / Texto', cat_code: 'Código (outro)',
  cat_build: 'Build / Debug', cat_research: 'Pesquisa Web', cat_investigation: 'Investigação', cat_chat: 'Chat / Dúvida',
  alert_inchada: 'Conversa inchada: contexto chegou a {ctx} em {calls} chamadas ({share} do período). Abrir uma conversa nova teria saído mais barato.',
  alert_pesado_leve: 'Modelo pesado ({model}) numa tarefa leve ({calls} chamadas, {edits} edições). Um modelo médio resolveria.',
  alert_pesado_leve_group: 'Modelo pesado ({model}) usado em {n} subagentes leves ({calls} chamadas, {edits} edições). Um modelo médio ou leve resolveria.',
  alert_retrabalho: 'Retrabalho: o mesmo arquivo foi editado {n}x nessa conversa.',
  alert_cache: 'Só {share} do contexto veio de cache. Conversas curtas e trocas de modelo no meio derrubam o cache.',
  cl_title: 'Conectar a um grupo', cl_tag: 'QuotaVisor',
  cl_pitch: 'Divida um plano de IA com o time e veja quem usa a cota. Crie um grupo no QuotaVisor, abra Chaves de coleta, gere uma chave e cole aqui.',
  cl_open: 'Abrir o QuotaVisor', cl_ph: 'chave qg_…', cl_connect: 'Conectar', cl_connecting: 'Conectando…',
  cl_on: 'Conectado a um grupo do QuotaVisor', cl_key: 'chave {k}…', cl_sent: 'enviado {t}', cl_never: 'nada enviado ainda',
  cl_sync: 'Enviar agora', cl_off: 'Desconectar', cl_confirm_off: 'Desconectar do grupo? Esta máquina para de enviar o consumo.',
  cl_sends: 'Envia só números a cada 3 min: tokens, modelo, tipo de tarefa, horário e % de cota. Nunca prompts, código ou nomes de arquivo.',
  cl_err_invalid_format: 'Isso não parece uma chave de coleta (ela começa com qg_ ou qvg_).',
  cl_err_email_required: 'Ainda lendo o e-mail da sua conta do Antigravity (tente de novo em 1 minuto).',
  cl_err_email_not_invited: 'Este e-mail ainda não foi convidado no grupo. Peça ao dono do grupo para adicionar seu e-mail em Vagas & membros.',
  cl_err_invalid_token: 'A chave foi recusada. Pode ter sido revogada: gere uma nova no QuotaVisor.',
  cl_err_offline: 'Não consegui falar com o QuotaVisor. Confira a conexão e tente de novo.', cl_err_server: 'O QuotaVisor não aceitou o pedido. Tente de novo em um minuto.',
  cl_err_retry: 'Não deu para enviar agora; tento de novo sozinho.', cl_ok: 'Conectado! O consumo aparece no grupo em poucos minutos.', cl_synced: 'Enviado.',
  cl_revoked: 'A chave parou de funcionar (revogada ou removida do grupo). Cole uma chave nova para reconectar.',
  cl_offline: 'O último envio falhou; tento de novo sozinho.',
  updateAvailable: 'Nova versão {v} disponível', updateBtn: 'Atualizar', updating: 'Atualizando…',
  updated: 'Atualizado para {v}. Feche e abra o painel de novo para carregar.', reopenPanel: 'A versão {v} já está instalada. Feche e abra o painel de novo para ver (se continuar igual, reinicie o Antigravity).', updateFailed: 'Falha ao atualizar: {e}',
  checkUpdates: 'procurar atualização', checking: 'procurando…', upToDate: 'Você está na versão mais nova ({v}).',
  updateOffline: 'Não consegui falar com o GitHub para procurar atualização.',
  hook_ctx300: '🔴 **QuotaGuard** · Esta conversa já envia **{ctx} tokens de contexto a cada chamada** ({calls} chamadas até agora). Cada nova mensagem aqui custa caro. Se puder, peça um resumo e continue numa **conversa nova**.',
  hook_ctx150: '🟡 **QuotaGuard** · Esta conversa passou de **{ctx} tokens de contexto** por chamada ({calls} chamadas). Se o assunto mudou, abrir uma **conversa nova** sai bem mais barato.',
  hook_heavyShort: '🟡 **QuotaGuard** · Mensagem curta num modelo **pesado** ({model}). Para perguntas rápidas, um modelo médio ou leve resolve e poupa cota.',
  hook_rework: '🟡 **QuotaGuard** · O arquivo **{file}** já foi editado **{n}x** nesta conversa. Vale parar, revisar o plano e dar uma instrução mais precisa antes de seguir.',
  hook_quota: '{icon} **QuotaGuard** · Cota {win} **{group}**: restam **{p}%** (renova {when}). Se puder, use um modelo de outro grupo por enquanto.',
  hw_weekly: 'semanal', hw_5h: 'de 5 horas',
  notify_low: '{group}: cota {win} com {p}% restante · renova {when}', nw_weekly: 'semanal', nw_5h: 'de 5h',
  ai_head: 'QuotaGuard — período "{p}" (desde {from}; monitorando desde {inst}{hist}).', ai_start: 'o início', ai_hist: ', histórico anterior incluído',
  ai_total: 'Total: {tot} tokens ({i} input, {k} cache, {o} output) em {convs} conversas e {calls} chamadas. Cache: {cache}.',
  ai_byModel: 'Por modelo: {x}.', ai_byCat: 'Por categoria: {x}.',
  ai_waste: 'Desperdício: pesado em tarefa leve {hl} conv ({hlt}); conversas inchadas {b} ({bt}); retrabalho {r} conv.',
  ai_alerts: 'Alertas:', ai_top: 'Top conversas:',
  ai_tail: 'O painel visual já está aberto para o usuário; responda em poucas linhas, sem repetir todos os números. Ao citar uma conversa, use o link markdown exatamente como acima (conversation://...), para o usuário poder clicar.',
};

export const LANGS = { en, pt };
export const LANG_NAMES = { en: 'English', pt: 'Português' };

// "pt-BR", "pt_PT.UTF-8" → "pt"; qualquer outro → "en"
export function normLang(x) {
  const s = String(x || '').toLowerCase();
  for (const k of Object.keys(LANGS)) if (s === k || s.startsWith(k + '-') || s.startsWith(k + '_')) return k;
  return 'en';
}

export function t(lang, key, vars) {
  let s = (LANGS[lang] && LANGS[lang][key]) ?? en[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}

// Rótulo de data curto: 04/12 (pt) ou 12/04 (en).
export function dayLabel(lang, isoDay) {
  const [, m, d] = isoDay.split('-');
  return lang === 'pt' ? `${d}/${m}` : `${m}/${d}`;
}

const TIER_SUFFIX = /-(?:tiered-)?(xhigh|high|medium|low)$/i;
const TIER_LABELS = { xhigh: 'XHigh', high: 'High', medium: 'Medium', low: 'Low' };

// "gemini-4-hydrogen-tiered-high" → "Gemini 4 Hydrogen"
export function formatModelBase(model) {
  const s = String(model || '').trim();
  if (!s) return '';
  const clean = s.replace(TIER_SUFFIX, '').replace(/(\d+)-(\d+)/g, '$1.$2');
  return clean
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => (/^gpt$/i.test(w) ? 'GPT' : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

// "gemini-4-hydrogen-tiered-high" → "Gemini 4 Hydrogen (High)"
export function formatModelName(model) {
  const s = String(model || '').trim();
  if (!s) return '';
  const m = s.match(TIER_SUFFIX);
  const base = formatModelBase(s);
  return m ? `${base} (${TIER_LABELS[m[1].toLowerCase()] || m[1]})` : base;
}
