import { App, applyDocumentTheme, applyHostStyleVariables } from '@modelcontextprotocol/ext-apps/app-with-deps';

const $ = (s) => document.querySelector(s);
const fmt = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n || 0);
const pc = (x) => `${Math.round((x || 0) * 100)}%`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dt = (iso) => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
const TIER = { Leve: 'leve', 'Médio': 'medio', Pesado: 'pesado' };
const PERIODOS = [['hoje', 'Hoje'], ['semana', 'Semana'], ['7d', '7 dias'], ['30d', '30 dias'], ['tudo', 'Tudo']];

let state = { periodo: 'semana', data: null, loading: false, expand: {} };
// lista completa de conversas (paginada no servidor)
const LIST0 = { open: false, pagina: 1, tamanho: 20, categoria: '', modelo: '', projeto: '', peso: '', ordem: 'tokens', busca: '' };
let list = { ...LIST0, data: null, loading: false };
const app = new App({ name: 'QuotaGuard', version: '0.1.0' }, {});

function theme(ctx) {
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

app.ontoolinput = ({ arguments: a }) => { if (a?.periodo) state.periodo = a.periodo; render(); };
app.ontoolresult = (res) => { if (res?.structuredContent) { state.data = res.structuredContent; state.periodo = state.data.periodo; } render(); };
app.onhostcontextchanged = theme;

async function call(name, args, { silent = false } = {}) {
  if (state.loading) return;
  state.loading = true; if (!silent) render();
  try {
    const res = await app.callServerTool({ name, arguments: args });
    if (res?.structuredContent) state.data = res.structuredContent;
  } catch (e) {
    state.error = String(e?.message || e);
  } finally {
    state.loading = false; render();
  }
}

async function loadList({ silent = false } = {}) {
  if (list.loading) return;
  list.loading = true; if (!silent) render();
  try {
    const { open, data, loading, ...f } = list;
    const res = await app.callServerTool({ name: 'conversas', arguments: { ...f, periodo: state.periodo } });
    if (res?.structuredContent) { list.data = res.structuredContent; list.pagina = list.data.page; }
  } catch (e) { state.error = String(e?.message || e); }
  finally { list.loading = false; render(); }
}
function openList(filters = {}) {
  list = { ...LIST0, ...filters, open: true, data: null, loading: false };
  loadList().then(() => document.getElementById('convs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

// Atualiza sozinho a cada 30 s enquanto o painel está visível.
setInterval(() => {
  if (document.visibilityState !== 'visible' || !state.data) return;
  call('dados', { periodo: state.periodo }, { silent: true });
  if (list.open) loadList({ silent: true });
}, 30_000);

function bars(items, opts = {}) {
  if (!items?.length) return '<p class="muted">Sem dados.</p>';
  const max = Math.max(...items.map((x) => x.tot)) || 1;
  const limit = opts.limit || 8;
  const open = opts.key && state.expand[opts.key];
  const shown = open ? items : items.slice(0, limit);
  const more = opts.key && items.length > limit
    ? `<button class="link more" data-expand="${opts.key}">${open ? 'mostrar menos' : `+ ${items.length - limit} mais`}</button>` : '';
  return `<ul class="bars">${shown.map((x) => `
    <li ${opts.filter ? `class="click" data-f="${opts.filter}" data-v="${esc(x.name)}" title="Ver conversas: ${esc(x.name)}"` : ''}>
      <div class="bl"><span class="name">${esc(x.name)}</span>${x.tier ? `<span class="tag ${TIER[x.tier]}">${x.tier}</span>` : ''}</div>
      <div class="track"><div class="fill ${x.tier ? TIER[x.tier] : ''}" style="width:${(x.tot / max) * 100}%"></div></div>
      <div class="bv">${fmt(x.tot)} <span class="muted">${pc(x.pct)}</span></div>
    </li>`).join('')}</ul>${more}`;
}

function days(list) {
  if (!list?.length) return '<p class="muted">Sem dados.</p>';
  const max = Math.max(...list.map((x) => x.tot)) || 1;
  return `<div class="days">${list.map((d) => `
    <div class="day" title="${d.week ? 'semana de ' : ''}${d.day}: ${fmt(d.tot)}">
      <div class="col"><div class="colfill" style="height:${Math.max(2, (d.tot / max) * 100)}%"></div></div>
      <span>${esc(d.label || d.day)}</span>
    </div>`).join('')}</div>`;
}

const JANELA = { weekly: 'Semanal', '5h': '5 horas' };
function quotaSection(q) {
  if (!q?.groups?.length) return '';
  const quando = (iso) => iso ? new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
  const short = { 'Gemini Models': 'Gemini', 'Claude and GPT models': 'Claude/GPT' };
  const pill = (b) => {
    const lvl = b.remaining == null ? '' : b.remaining <= 0.10 ? 'crit' : b.remaining <= 0.25 ? 'warn' : 'ok';
    return `<span class="qp ${lvl}">${b.window === 'weekly' ? 'semana' : b.window === '5h' ? '5h' : esc(b.window)} <b>${b.remaining == null ? '—' : Math.round(b.remaining * 100) + '%'}</b></span>`;
  };
  const line = `<button class="qline" data-expand="quota" title="${state.expand.quota ? 'Recolher' : 'Ver detalhes'}">
    <span class="qtitle">Cota da conta</span>
    ${q.groups.map((g) => `<span class="qgrp"><span class="muted">${esc(short[g.name] || g.name)}</span> ${g.buckets.map(pill).join(' ')}</span>`).join('<span class="qsep">·</span>')}
    <span class="qchev">${state.expand.quota ? '▾ recolher' : '▸ detalhes'}</span>
  </button>`;
  if (!state.expand.quota) return `<section class="card qcompact">${line}</section>`;
  return `<section class="card qcompact">${line}
    <p class="muted sm">Lida do Antigravity às ${dt(q.t)} · % = quanto ainda resta.</p>
    <div class="qgrid">${q.groups.map((g) => `
      <div class="qg">
        <div class="qname">${esc(g.name || g.models[0] || '')}</div><div class="muted sm">${esc(g.models.join(', '))}</div>
        ${g.buckets.map((b) => {
          const used = b.remaining == null ? null : 1 - b.remaining;
          const lvl = b.remaining == null ? '' : b.remaining <= 0.10 ? 'crit' : b.remaining <= 0.25 ? 'warn' : '';
          return `<div class="qb">
            <div class="qrow"><span>${JANELA[b.window] || esc(b.window)}</span><b class="${lvl}">${b.remaining == null ? '—' : `restam ${Math.round(b.remaining * 100)}%`}</b></div>
            <div class="track"><div class="fill qfill ${lvl}" style="width:${used == null ? 0 : Math.max(1, used * 100)}%"></div></div>
            <div class="muted sm">renova ${quando(b.reset)} · esta máquina neste ciclo: <b>${fmt(b.local.noCache)}</b> sem cache (${b.local.calls} chamadas)</div>
          </div>`;
        }).join('')}
      </div>`).join('')}</div>
    <p class="muted sm">A cota é da conta inteira (todas as pessoas que usam). Aqui aparece só a parte desta máquina; com todos usando o QuotaGuard, dá para comparar as partes.</p>
  </section>`;
}

function render() {
  const d = state.data;
  const head = `
    <header>
      <div>
        <h1>QuotaGuard${d?.plan ? ` <span class="plan" title="Plano da conta logada no Antigravity">${esc(d.plan.name)}</span>` : ''}</h1>
        <p class="muted">${d ? `Monitorando desde ${dt(d.installedAt)}${d.importHistory ? ' · histórico anterior incluído' : ''} · atualizado às ${new Date(d.generatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} <button class="link" id="refresh" ${state.loading ? 'disabled' : ''}>↻</button>` : 'Carregando…'}</p>
      </div>
      <nav>${PERIODOS.map(([k, l]) => `<button data-p="${k}" class="${state.periodo === k ? 'on' : ''}" ${state.loading ? 'disabled' : ''}>${l}</button>`).join('')}</nav>
    </header>`;
  if (!d) { $('#root').innerHTML = head + '<p class="muted pad">Lendo seu consumo…</p>'; bind(); return; }
  const t = d.totals;
  const empty = !t.tot;
  $('#root').innerHTML = head + `
    ${state.error ? `<div class="alert alto">${esc(state.error)}</div>` : ''}
    <section class="kpis">
      <div class="kpi"><b>${fmt(t.tot)}</b><span>tokens no período</span></div>
      <div class="kpi"><b>${fmt(t.input + t.output)}</b><span>sem cache (input + output)</span></div>
      <div class="kpi"><b>${pc(t.cacheRatio)}</b><span>do contexto veio de cache</span></div>
      <div class="kpi"><b>${t.convs}</b><span>conversas · ${t.calls} chamadas</span></div>
    </section>
    ${empty ? `
      <div class="card emptyc">
        <p>Nenhum consumo registrado neste período desde a instalação.</p>
        ${d.importHistory ? '' : '<button id="hist">Ver também o histórico anterior à instalação</button>'}
      </div>` : ''}
    ${quotaSection(d.quota)}
    ${d.alerts.length ? `<section class="card"><h2>Onde dá para economizar</h2>${d.alerts.map((a) => `
      <div class="alert ${a.level}"><b>${esc(a.title || '')}</b>${a.title ? ' — ' : ''}${esc(a.text)}</div>`).join('')}</section>` : (empty ? '' : '<section class="card"><h2>Onde dá para economizar</h2><p class="muted">Nada fora do normal neste período. 👍</p></section>')}
    ${d.sentAlerts?.length ? `<section class="card"><h2>Avisos mostrados durante as conversas</h2>${d.sentAlerts.map((a) => `
      <div class="alert ${a.kind === 'ctx300' ? 'alto' : 'medio'}"><span class="muted sm">${a.conv ? `<button class="eye" data-conv="${esc(a.conv)}" title="Ver detalhes">👁</button> ` : ''}${dt(a.t)} · ${esc(a.title)}</span><br>${esc(a.text.replace(/\*\*/g, '').replace(/^[🔴🟡]\s*QuotaGuard\s*·\s*/u, ''))}</div>`).join('')}</section>` : ''}
    <section class="grid">
      <div class="card"><h2>Por modelo</h2>${bars(d.byModel, { key: 'model', filter: 'modelo' })}</div>
      <div class="card"><h2>Por tipo de tarefa</h2>${bars(d.byCategory, { key: 'cat', filter: 'categoria' })}</div>
    </section>
    <section class="grid">
      <div class="card"><h2>${d.byDay?.[0]?.week ? 'Por semana' : 'Por dia'}</h2>${days(d.byDay)}</div>
      <div class="card"><h2>Por peso do modelo</h2>${bars(d.byTier.map((x) => ({ ...x, tier: x.name })), { filter: 'peso' })}
        <h2 class="mt">Por projeto</h2>${bars(d.byProject, { limit: 5, key: 'proj', filter: 'projeto' })}</div>
    </section>
    ${list.open ? listSection() : topSection(d)}
    <footer class="muted sm">
      Só números saem dos seus históricos (modelo, tokens, nome das ferramentas). O texto das conversas nunca é lido.
      <label><input type="checkbox" id="histToggle" ${d.importHistory ? 'checked' : ''}> incluir histórico anterior à instalação</label>
    </footer>`;
  bind();
}

function convRows(items) {
  return `<div class="tw"><table>
    <thead><tr><th>Conversa</th><th>Modelo</th><th>Tarefa</th><th>Complexidade</th><th class="r">Chamadas</th><th class="r">Tokens</th></tr></thead>
    <tbody>${items.map((c) => `<tr>
      <td><div class="tt"><button class="eye" data-conv="${esc(c.id)}" title="Ver detalhes">👁</button> ${esc(c.title)}</div><div class="muted sm">${esc(c.proj)} · ${dt(c.last)}</div></td>
      <td><span class="tag ${TIER[c.tier]}">${c.tier}</span> <span class="sm">${esc(c.model)}</span></td>
      <td>${esc(c.cat)}</td><td>${c.complexity}</td>
      <td class="r">${c.calls}</td><td class="r"><b>${fmt(c.tot)}</b></td></tr>`).join('')}</tbody></table></div>`;
}

function topSection(d) {
  return `<section class="card" id="convs">
    <div class="sh"><h2>Conversas que mais gastaram</h2>${d.totals.convs > d.top.length ? `<button class="btn" id="seeAll">Ver todas (${d.totals.convs}) →</button>` : ''}</div>
    ${d.top.length ? convRows(d.top) : '<p class="muted">Sem conversas no período.</p>'}
  </section>`;
}

function listSection() {
  const L = list.data;
  const f = L?.facets || { categorias: [], modelos: [], projetos: [], pesos: [] };
  const sel = (key, label, opts) => `<label class="fl">${label}<select data-k="${key}"><option value="">Todos</option>${opts.map((o) => `<option ${list[key] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
  const active = ['categoria', 'modelo', 'projeto', 'peso', 'busca'].some((k) => list[k]);
  return `<section class="card" id="convs">
    <div class="sh"><h2>Todas as conversas ${L ? `<span class="muted sm">· ${L.total} no período · ${fmt(L.somaTokens)} tokens</span>` : ''}</h2><button class="btn" id="closeList">← Voltar ao resumo</button></div>
    <div class="filters">
      <input type="search" id="busca" placeholder="Buscar pelo título…" value="${esc(list.busca)}">
      ${sel('categoria', 'Tarefa', f.categorias)}${sel('modelo', 'Modelo', f.modelos)}${sel('projeto', 'Projeto', f.projetos)}${sel('peso', 'Peso', f.pesos)}
      <label class="fl">Ordenar<select data-k="ordem">${[['tokens', 'Mais tokens'], ['chamadas', 'Mais chamadas'], ['recente', 'Mais recentes'], ['nome', 'Nome']].map(([v, l]) => `<option value="${v}" ${list.ordem === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${active ? '<button class="link" id="clearF">limpar filtros</button>' : ''}
    </div>
    ${!L ? '<p class="muted pad">Carregando…</p>' : L.items.length ? convRows(L.items) : '<p class="muted pad">Nenhuma conversa com esses filtros.</p>'}
    ${L && L.pages > 1 ? `<div class="pager">
      <button class="btn" data-pg="1" ${L.page <= 1 ? 'disabled' : ''}>«</button>
      <button class="btn" data-pg="${L.page - 1}" ${L.page <= 1 ? 'disabled' : ''}>‹ Anterior</button>
      <span>Página <b>${L.page}</b> de ${L.pages}</span>
      <button class="btn" data-pg="${L.page + 1}" ${L.page >= L.pages ? 'disabled' : ''}>Próxima ›</button>
      <button class="btn" data-pg="${L.pages}" ${L.page >= L.pages ? 'disabled' : ''}>»</button>
    </div>` : ''}
  </section>`;
}

// O Antigravity não deixa o painel navegar até uma conversa; o 👁 mostra os detalhes aqui.
function findConv(id) {
  const pools = [state.data?.top || [], list.data?.items || []];
  for (const p of pools) { const c = p.find((x) => x.id === id); if (c) return c; }
  return null;
}
function openConv(id) {
  const c = findConv(id);
  const a = (state.data?.sentAlerts || []).filter((x) => x.conv === id);
  const title = c?.title || a[0]?.title || '(conversa)';
  const row = (k, v) => `<div class="mrow"><span class="muted">${k}</span><b>${v}</b></div>`;
  const html = `<div class="modal-bg" id="mbg"><div class="modal" role="dialog">
    <div class="sh"><h2>${esc(title)}</h2><button class="btn" id="mclose">Fechar</button></div>
    ${c ? `
      <p class="muted sm">${esc(c.proj)} · última atividade ${dt(c.last)}</p>
      ${row('Modelo principal', `<span class="tag ${TIER[c.tier]}">${c.tier}</span> ${esc(c.model)}`)}
      ${row('Tipo de tarefa', esc(c.cat))}
      ${row('Complexidade', c.complexity)}
      ${row('Chamadas ao modelo', c.calls)}
      ${row('Tokens (total)', fmt(c.tot))}
      ${row('Sem cache (input + output)', `${fmt(c.i + c.o)} <span class="muted sm">(${fmt(c.i)} in · ${fmt(c.o)} out)</span>`)}
      ${row('Cache', `${fmt(c.k)} <span class="muted sm">(${pc(c.k / ((c.i + c.k) || 1))} do contexto)</span>`)}
      ${row('Maior contexto numa chamada', fmt(c.maxCtx))}
      ${row('Edições de arquivo', `${c.edits}${c.rework >= 6 ? ` <span class="warnc">· um arquivo editado ${c.rework}x</span>` : ''}`)}
    ` : '<p class="muted">Sem detalhes desta conversa no período selecionado.</p>'}
    ${a.length ? `<h2 class="mt">Avisos nesta conversa</h2>${a.map((x) => `<div class="alert medio sm">${dt(x.t)} · ${esc(x.text.replace(/\*\*/g, '').replace(/^[🔴🟡]\s*QuotaGuard\s*·\s*/u, ''))}</div>`).join('')}` : ''}
    <p class="muted sm mt">Para abrir a conversa, procure pelo título na barra lateral, ou pergunte no chat "quanto gastei?": lá os nomes viram links.</p>
  </div></div>`;
  document.body.insertAdjacentHTML('beforeend', html);
  const close = () => document.getElementById('mbg')?.remove();
  document.getElementById('mclose').onclick = close;
  document.getElementById('mbg').onclick = (e) => { if (e.target.id === 'mbg') close(); };
  document.addEventListener('keydown', function esc1(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc1); } });
}
function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.className = 'show';
  clearTimeout(t._h); t._h = setTimeout(() => { t.className = ''; }, 5000);
}

function bind() {
  document.querySelectorAll('nav button').forEach((b) => b.onclick = () => { state.periodo = b.dataset.p; list.pagina = 1; call('dados', { periodo: state.periodo }).then(() => { if (list.open) loadList(); }); });
  document.querySelectorAll('button.eye').forEach((b) => b.onclick = () => openConv(b.dataset.conv));
  document.querySelectorAll('[data-expand]').forEach((b) => b.onclick = () => { state.expand[b.dataset.expand] = !state.expand[b.dataset.expand]; render(); });
  document.querySelectorAll('li.click').forEach((li) => li.onclick = () => openList({ [li.dataset.f]: li.dataset.v }));
  const sa = $('#seeAll'); if (sa) sa.onclick = () => openList();
  const cl = $('#closeList'); if (cl) cl.onclick = () => { list = { ...LIST0, data: null, loading: false }; render(); };
  const cf = $('#clearF'); if (cf) cf.onclick = () => openList({ ordem: list.ordem });
  document.querySelectorAll('.filters select').forEach((el) => el.onchange = () => { list[el.dataset.k] = el.value; list.pagina = 1; loadList(); });
  const bu = $('#busca'); if (bu) bu.oninput = () => { clearTimeout(bu._t); bu._t = setTimeout(() => { list.busca = bu.value; list.pagina = 1; loadList().then(() => { const x = $('#busca'); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } }); }, 350); };
  document.querySelectorAll('[data-pg]').forEach((b) => b.onclick = () => { list.pagina = Number(b.dataset.pg); loadList().then(() => document.getElementById('convs')?.scrollIntoView({ block: 'start' })); });
  const rf = $('#refresh'); if (rf) rf.onclick = () => call('dados', { periodo: state.periodo });
  const h = $('#hist'); if (h) h.onclick = () => call('configurar', { importar_historico: true, periodo: state.periodo });
  const ht = $('#histToggle'); if (ht) ht.onchange = () => call('configurar', { importar_historico: ht.checked, periodo: state.periodo });
}

render();
await app.connect();
theme(app.getHostContext());
// Aberto pelo menu "+" ou pela barra lateral chega sem resultado: busca sozinho.
setTimeout(() => { if (!state.data && !state.loading) call('dados', { periodo: state.periodo }); }, 600);
