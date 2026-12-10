import { App, applyDocumentTheme, applyHostStyleVariables } from '@modelcontextprotocol/ext-apps/app-with-deps';
import { t, dayLabel, normLang, LANG_NAMES, formatModelName, formatModelBase } from '../shared/i18n.mjs';

const $ = (s) => document.querySelector(s);
const fmt = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n || 0);
const pc = (x) => `${Math.round((x || 0) * 100)}%`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Idioma: o servidor decide (sistema ou escolha no painel); até a 1ª resposta, usa o do navegador.
const L = () => state.data?.lang || normLang(navigator.language);
const T = (k, v) => t(L(), k, v);
const LOC = () => T('locale');
const dt = (iso) => iso ? new Date(iso).toLocaleString(LOC(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
const TIER = { light: 'leve', medium: 'medio', heavy: 'pesado' };
const tierName = (k) => T(`tier_${k}`);
const catName = (k) => T(`cat_${k}`);
const projName = (k) => (!k || k === '__none__') ? T('noProject') : k;
const titleOf = (x, item) => {
  if (x) return x;
  if (item?.count > 1) return item.parentTitle ? T('subagentsOfGroup', { n: item.count, parent: item.parentTitle }) : T('subagentsGroup', { n: item.count });
  if (item?.sub && item?.parentTitle) return T('subagentOf', { parent: item.parentTitle });
  return T('untitled');
};
const alertKey = (a) => `${a.kind}|${a.conv || ''}|${a.count || 1}`;
const PERIODOS = ['hoje', 'semana', '7d', '30d', 'tudo'];

let state = { periodo: 'semana', data: null, loading: false, expand: {}, upd: null, dismissed: new Set(), cloudOpen: false, cloudBusy: false, cloudErr: '' };
// lista completa de conversas (paginada no servidor)
const LIST0 = { open: false, pagina: 1, tamanho: 20, categoria: '', modelo: '', projeto: '', peso: '', ordem: 'tokens', busca: '' };
let list = { ...LIST0, data: null, loading: false };
const EYE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/></svg>';
const PANEL_V = __PANEL_V__; // versão do package.json, embutida no build (comparada com a instalada)
const app = new App({ name: 'QuotaGuard', version: PANEL_V }, {});

function theme(ctx) {
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

app.ontoolinput = ({ arguments: a }) => { if (a?.periodo) state.periodo = a.periodo; render(); };
app.ontoolresult = (res) => { if (res?.structuredContent) { state.data = res.structuredContent; state.periodo = state.data.periodo; } render(); autoCheck(); };

// Ao abrir o painel: se a última checagem de versão tem mais de 30 min, checa sozinho (sem precisar clicar).
let autoChecked = false;
async function autoCheck() {
  const u = state.data?.update;
  if (autoChecked || !u || u.dev) return;
  autoChecked = true;
  const age = u.checkedAt ? Date.now() - Date.parse(u.checkedAt) : Infinity;
  if (age < 30 * 60e3) return;
  await direct('atualizar', { acao: 'checar', periodo: state.periodo });
  render();
}
app.onhostcontextchanged = theme;

async function call(name, args, { silent = false } = {}) {
  if (state.loading) return null;
  state.loading = true; if (!silent) render();
  try {
    const res = await app.callServerTool({ name, arguments: args });
    if (res?.isError) throw new Error(res.content?.[0]?.text || 'error');
    if (res?.structuredContent) state.data = res.structuredContent;
    state.error = null;
    return res?.structuredContent || null;
  } catch (e) {
    state.error = String(e?.message || e);
    return null;
  } finally {
    state.loading = false; render();
  }
}

// Chamada direta (sem a trava de "carregando"): usada pelos botões de atualização.
async function direct(name, args) {
  try {
    const res = await app.callServerTool({ name, arguments: args });
    if (res?.isError) throw new Error(res.content?.[0]?.text || 'error');
    if (res?.structuredContent) state.data = res.structuredContent;
    return { ok: true, data: res?.structuredContent || null };
  } catch (e) { return { ok: false, error: String(e?.message || e) }; }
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
  if (!items?.length) return `<p class="muted">${T('noData')}</p>`;
  const max = Math.max(...items.map((x) => x.tot)) || 1;
  const label = opts.label || ((x) => x);
  const limit = opts.limit || 8;
  const open = opts.key && state.expand[opts.key];
  const shown = open ? items : items.slice(0, limit);
  const more = opts.key && items.length > limit
    ? `<button class="link more" data-expand="${opts.key}">${open ? T('showLess') : T('more', { n: items.length - limit })}</button>` : '';
  return `<ul class="bars">${shown.map((x) => `
    <li ${opts.filter ? `class="click" data-f="${opts.filter}" data-v="${esc(x.name)}" title="${esc(T('seeConvs', { x: label(x.name) }))}"` : ''}>
      <div class="bl"><span class="name">${esc(label(x.name))}</span>${x.tier && !opts.noTag ? `<span class="tag ${TIER[x.tier]}">${tierName(x.tier)}</span>` : ''}</div>
      <div class="track"><div class="fill ${x.tier ? TIER[x.tier] : ''}" style="width:${(x.tot / max) * 100}%"></div></div>
      <div class="bv">${fmt(x.tot)} <span class="muted">${pc(x.pct)}</span></div>
    </li>`).join('')}</ul>${more}`;
}

function days(list) {
  if (!list?.length) return `<p class="muted">${T('noData')}</p>`;
  const max = Math.max(...list.map((x) => x.tot)) || 1;
  return `<div class="days">${list.map((d) => `
    <div class="day" title="${d.week ? T('weekOf') : ''}${dayLabel(L(), d.day)}: ${fmt(d.tot)}">
      <div class="col"><div class="colfill" style="height:${Math.max(2, (d.tot / max) * 100)}%"></div></div>
      <span>${esc(dayLabel(L(), d.day))}</span>
    </div>`).join('')}</div>`;
}

const winName = (w) => ['weekly', '5h'].includes(w) ? T(`w_${w}`) : esc(w);
function quotaSection(q) {
  if (!q?.groups?.length) return `<section class="card qcompact"><div class="qline"><span class="qtitle">${T('quotaTitle')}</span> <span class="muted sm">${T('quotaUnavailable')}</span></div></section>`;
  const stale = q.t && (Date.now() - Date.parse(q.t) > 30 * 60_000);
  const quando = (iso) => iso ? new Date(iso).toLocaleString(LOC(), { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
  const short = { 'Gemini Models': 'Gemini', 'Claude and GPT models': 'Claude/GPT' };
  const pill = (b) => {
    const lvl = b.remaining == null ? '' : b.remaining <= 0.10 ? 'crit' : b.remaining <= 0.25 ? 'warn' : 'ok';
    return `<span class="qp ${lvl}">${['weekly', '5h'].includes(b.window) ? T(`pill_${b.window}`) : esc(b.window)} <b>${b.remaining == null ? '—' : Math.round(b.remaining * 100) + '%'}</b></span>`;
  };
  const line = `<button class="qline" data-expand="quota" title="${state.expand.quota ? T('collapse') : T('seeDetails')}">
    <span class="qtitle">${T('quotaTitle')}</span>
    ${q.groups.map((g) => `<span class="qgrp"><span class="muted">${esc(short[g.name] || g.name)}</span> ${g.buckets.map(pill).join(' ')}</span>`).join('<span class="qsep">·</span>')}
    <span class="qchev">${state.expand.quota ? T('chevCollapse') : T('chevDetails')}</span>
  </button>`;
  if (!state.expand.quota) return `<section class="card qcompact">${line}${stale ? `<p class="muted sm" style="margin:4px 0 0">${T('quotaStale')}</p>` : ''}</section>`;
  return `<section class="card qcompact">${line}
    <p class="muted sm">${T('quotaReadAt', { t: dt(q.t) })}${stale ? ` · <span class="warnc">${T('quotaStale')}</span>` : ''}</p>
    <div class="qgrid">${q.groups.map((g) => `
      <div class="qg">
        <div class="qname">${esc(g.name || g.models[0] || '')}</div><div class="muted sm">${esc(g.models.join(', '))}</div>
        ${g.buckets.map((b) => {
          const used = b.remaining == null ? null : 1 - b.remaining;
          const lvl = b.remaining == null ? '' : b.remaining <= 0.10 ? 'crit' : b.remaining <= 0.25 ? 'warn' : '';
          return `<div class="qb">
            <div class="qrow"><span>${winName(b.window)}</span><b class="${lvl}">${b.remaining == null ? '—' : T('left', { p: Math.round(b.remaining * 100) })}</b></div>
            <div class="track"><div class="fill qfill ${lvl}" style="width:${used == null ? 0 : Math.max(1, used * 100)}%"></div></div>
            <div class="muted sm">${T('renews', { when: quando(b.reset), n: fmt(b.local.noCache), c: b.local.calls })}</div>
          </div>`;
        }).join('')}
      </div>`).join('')}</div>
    <p class="muted sm">${T('quotaShared')}</p>
  </section>`;
}

const semGt = (a, b) => { const p = (v) => String(v).split('.').map(Number); const [x, y] = [p(a), p(b)]; for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
function updateBar(d) {
  const u = d.update;
  if (state.upd?.done) return `<div class="upd ok">${esc(T('updated', { v: state.upd.done }))}</div>`;
  if (u?.current && semGt(u.current, PANEL_V)) return `<div class="upd ok">${esc(T('reopenPanel', { v: u.current }))}</div>`;
  if (state.upd?.error) return `<div class="upd err">${esc(T('updateFailed', { e: state.upd.error }))}</div>`;
  if (!u?.available) return '';
  return `<div class="upd"><span>⬆ ${esc(T('updateAvailable', { v: u.latest }))} <span class="muted sm">(v${esc(u.current)})</span></span>
    <button class="btn primary" id="doUpdate" ${state.upd?.busy ? 'disabled' : ''}>${state.upd?.busy ? T('updating') : T('updateBtn')}</button></div>`;
}

function render() {
  const ki = $('#clKey'); if (ki) state.clKeep = { v: ki.value, f: document.activeElement === ki };
  const d = state.data;
  const head = `
    <header>
      <div>
        <h1>QuotaGuard${d?.plan ? ` <span class="plan" title="${esc(T('planTitle'))}">${esc(d.plan.name)}</span>` : ''}</h1>
        <p class="muted">${d ? `${T('monitoringSince', { d: dt(d.installedAt) })}${d.importHistory ? T('histIncluded') : ''}${T('updatedAt', { t: new Date(d.generatedAt).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }) })} <button class="link" id="refresh" ${state.loading ? 'disabled' : ''}>↻</button> · v${esc(d.update?.current || '?')} <button class="link u" id="chkUpd" ${state.upd?.checking ? 'disabled' : ''}>${state.upd?.checking ? T('checking') : T('checkUpdates')}</button>` : T('loading')}</p>
      </div>
      <nav>${PERIODOS.map((k) => `<button data-p="${k}" class="${state.periodo === k ? 'on' : ''}" ${state.loading ? 'disabled' : ''}>${T(`p_${k}`)}</button>`).join('')}</nav>
    </header>`;
  if (!d) { $('#root').innerHTML = head + `<p class="muted pad">${T('reading')}</p>`; bind(); return; }
  const tt = d.totals;
  const empty = !tt.tot;
  const alerts = d.alerts.filter((a) => !state.dismissed.has(alertKey(a)));
  const byConv = new Map();
  for (const a of alerts) if (a.conv) { if (!byConv.has(a.conv)) byConv.set(a.conv, []); byConv.get(a.conv).push(a); }
  const flagged = new Map();
  for (const a of d.alerts) if (a.conv) flagged.set(a.conv, a.tot || 0);
  const flaggedTot = [...flagged.values()].reduce((x, y) => x + y, 0);
  $('#root').innerHTML = head + `
    ${updateBar(d)}
    ${state.error ? `<div class="alert alto">${esc(state.error)}</div>` : ''}
    <section class="kpis">
      <div class="kpi"><b>${fmt(tt.tot)}</b><span>${T('kpiTokens')}</span></div>
      <div class="kpi"><b>${fmt(tt.input + tt.output)}</b><span>${T('kpiNoCache')}</span></div>
      <div class="kpi"><b>${pc(tt.cacheRatio)}</b><span>${T('kpiCache')}</span></div>
      <div class="kpi"><b>${tt.convs}</b><span>${T('kpiConvs', { n: tt.calls })}</span></div>
      <div class="kpi ${flaggedTot / (tt.tot || 1) >= 0.3 ? 'hot' : ''}"><b>${pc(flaggedTot / (tt.tot || 1))}</b><span>${T('kpiFlagged', { n: flagged.size })}</span></div>
    </section>
    <section class="strip">${quotaSection(d.quota)}${groupSection(d.cloud)}</section>
    ${membersSection(d.group)}
    ${empty ? `
      <div class="card emptyc">
        <p>${T('emptyPeriod')}</p>
        ${d.importHistory ? '' : `<button id="hist">${T('seeHistory')}</button>`}
      </div>` : ''}
    ${list.open ? listSection() : `
    <section class="dash">
      ${offendersSection(d, byConv, alerts)}
      <div class="col2">
        <div class="card"><h2>${d.byDay?.[0]?.week ? T('byWeek') : T('byDay')}</h2>${days(d.byDay)}</div>
        <div class="card"><h2>${T('byModel')}</h2>${bars(d.byModel, { key: 'model', filter: 'modelo', label: formatModelBase, limit: 6 })}</div>
      </div>
    </section>
    <section class="grid3">
      <div class="card"><h2>${T('byTask')}</h2>${bars(d.byCategory, { key: 'cat', filter: 'categoria', label: catName, limit: 5 })}</div>
      <div class="card"><h2>${T('byWeight')}</h2>${bars(d.byTier.map((x) => ({ ...x, tier: x.name })), { filter: 'peso', label: tierName, noTag: true })}</div>
      <div class="card"><h2>${T('byProject')}</h2>${bars(d.byProject, { limit: 5, key: 'proj', filter: 'projeto', label: projName })}</div>
    </section>`}
    ${d.sentAlerts?.length ? `<section class="card qcompact">
      <button class="qline" data-expand="sent"><span class="qtitle">${T('sentToggle', { n: d.sentAlerts.length })}</span><span class="qchev">${state.expand.sent ? '▲' : '▼'}</span></button>
      ${state.expand.sent ? `<div class="mt">${d.sentAlerts.map((a) => `
      <div class="alert ${a.kind === 'ctx300' ? 'alto' : 'medio'}"><span class="muted sm">${a.conv ? `<button class="eye" data-conv="${esc(a.conv)}" title="${esc(T('seeDetails'))}">${EYE}</button> ` : ''}${dt(a.t)} · ${esc(titleOf(a.title, a))}</span><br>${esc(a.text.replace(/\*\*/g, '').replace(/^[🔴🟡]\s*QuotaGuard\s*·\s*/u, ''))}</div>`).join('')}</div>` : ''}
    </section>` : ''}
    <footer class="muted sm">
      <span>${T('footerPrivacy')}</span>
      <span class="fr">
        <label><input type="checkbox" id="histToggle" ${d.importHistory ? 'checked' : ''}> ${T('includeHistory')}</label>
        <label>${T('language')} <select id="langSel">
          <option value="auto" ${d.langChoice === 'auto' ? 'selected' : ''}>${T('langAuto')}</option>
          ${Object.entries(LANG_NAMES).map(([k, n]) => `<option value="${k}" ${d.langChoice === k ? 'selected' : ''}>${n}</option>`).join('')}
        </select></label>
      </span>
    </footer>`;
  bind();
}

function convRows(items) {
  return `<div class="tw"><table>
    <thead><tr><th>${T('c_conv')}</th><th>${T('c_model')}</th><th>${T('c_task')}</th><th>${T('c_complexity')}</th><th class="r">${T('c_calls')}</th><th class="r">${T('c_tokens')}</th></tr></thead>
    <tbody>${items.map((c) => `<tr>
      <td><div class="tt"><button class="eye" data-conv="${esc(c.id)}" title="${esc(T('seeDetails'))}">${EYE}</button> ${esc(titleOf(c.title, c))}</div><div class="muted sm">${c.sub ? `<span class="subbadge">${esc(T('subagentLabel'))}</span> · ` : ''}${esc(projName(c.proj))} · ${dt(c.last)}</div></td>
      <td><span class="tag ${TIER[c.tier]}">${tierName(c.tier)}</span> <span class="sm" title="${esc(c.model)}">${esc(formatModelBase(c.model))}</span></td>
      <td>${esc(catName(c.cat))}</td><td>${T(`cx_${c.complexity}`)}</td>
      <td class="r">${c.calls}</td><td class="r"><b>${fmt(c.tot)}</b></td></tr>`).join('')}</tbody></table></div>`;
}

// Ranking das conversas que mais gastaram, com os alertas de cada uma como selos.
function offendersSection(d, byConv, alerts) {
  const top = d.top.slice(0, 10);
  const tot = d.totals.tot || 1;
  const max = Math.max(1, ...top.map((c) => c.tot));
  const inTop = new Set(top.map((c) => c.id));
  const others = alerts.filter((a) => !a.conv || !inTop.has(a.conv));
  const badge = (a) => `<span class="badge ${a.level}" title="${esc(T(`alert_${a.kind}`, a.vars))}">${esc(T(`off_${a.kind}`, a.vars))}</span>`;
  return `<div class="card" id="convs">
    <div class="sh"><h2>${T('offenders')}</h2>${d.totals.convs > top.length ? `<button class="btn" id="seeAll">${T('seeAll', { n: d.totals.convs })}</button>` : ''}</div>
    ${top.length ? `<ol class="off">${top.map((c, i) => {
      const al = byConv.get(c.id) || [];
      return `<li class="${al.some((a) => a.level === 'alto') ? 'hot' : al.length ? 'warm' : ''}">
        <span class="rk">${i + 1}</span>
        <div class="oc">
          <div class="ot"><button class="eye" data-conv="${esc(c.id)}" title="${esc(T('seeDetails'))}">${EYE}</button><span class="name">${esc(titleOf(c.title, c))}</span>${al.map(badge).join('')}</div>
          <div class="track"><div class="fill ${TIER[c.tier]}" style="width:${(c.tot / max) * 100}%"></div></div>
          <div class="muted sm">${c.sub ? `${esc(T('subagentLabel'))} · ` : ''}<span class="tag ${TIER[c.tier]}">${tierName(c.tier)}</span> ${esc(formatModelBase(c.model))} · ${esc(catName(c.cat))} · ${esc(projName(c.proj))} · ${c.calls} ${esc(T('c_calls').toLowerCase())} · ctx ${fmt(c.maxCtx)}</div>
        </div>
        <div class="ov"><b>${fmt(c.tot)}</b><span class="muted sm">${pc(c.tot / tot)}</span></div>
      </li>`;
    }).join('')}</ol>` : `<p class="muted">${T('noConvs')}</p>`}
    ${others.length ? `<h2 class="mt">${T('offOthers')}</h2>${others.map((a) => `
      <div class="alert row ${a.level}">
        <div class="alert-txt sm">${a.conv && (!a.count || a.count === 1) ? `<button class="eye" data-conv="${esc(a.conv)}" title="${esc(T('seeDetails'))}">${EYE}</button> ` : ''}${a.title || a.conv ? `<b>${esc(titleOf(a.title, a))}</b> — ` : ''}${esc(T(`alert_${a.kind}`, a.vars))}</div>
        <button class="dismiss" data-dismiss="${esc(alertKey(a))}" title="${esc(T('dismiss'))}" aria-label="${esc(T('dismiss'))}">×</button>
      </div>`).join('')}` : ''}
  </div>`;
}

function listSection() {
  const Ld = list.data;
  const f = Ld?.facets || { categorias: [], modelos: [], projetos: [], pesos: [] };
  const sel = (key, label, opts, name = (x) => x) => `<label class="fl">${label}<select data-k="${key}"><option value="">${T('all')}</option>${opts.map((o) => `<option value="${esc(o)}" ${list[key] === o ? 'selected' : ''}>${esc(name(o))}</option>`).join('')}</select></label>`;
  const active = ['categoria', 'modelo', 'projeto', 'peso', 'busca'].some((k) => list[k]);
  return `<section class="card" id="convs">
    <div class="sh"><h2>${T('allConvs')} ${Ld ? `<span class="muted sm">${T('listMeta', { n: Ld.total, t: fmt(Ld.somaTokens) })}</span>` : ''}</h2><button class="btn" id="closeList">${T('back')}</button></div>
    <div class="filters">
      <input type="search" id="busca" placeholder="${esc(T('search'))}" value="${esc(list.busca)}">
      ${sel('categoria', T('fTask'), f.categorias, catName)}${sel('modelo', T('fModel'), f.modelos, formatModelName)}${sel('projeto', T('fProject'), f.projetos, projName)}${sel('peso', T('fWeight'), f.pesos, tierName)}
      <label class="fl">${T('sort')}<select data-k="ordem">${[['tokens', 'sortTokens'], ['chamadas', 'sortCalls'], ['recente', 'sortRecent'], ['nome', 'sortName']].map(([v, l]) => `<option value="${v}" ${list.ordem === v ? 'selected' : ''}>${T(l)}</option>`).join('')}</select></label>
      ${active ? `<button class="link" id="clearF">${T('clearFilters')}</button>` : ''}
    </div>
    ${!Ld ? `<p class="muted pad">${T('loading')}</p>` : Ld.items.length ? convRows(Ld.items) : `<p class="muted pad">${T('noMatch')}</p>`}
    ${Ld && Ld.pages > 1 ? `<div class="pager">
      <button class="btn" data-pg="1" ${Ld.page <= 1 ? 'disabled' : ''}>«</button>
      <button class="btn" data-pg="${Ld.page - 1}" ${Ld.page <= 1 ? 'disabled' : ''}>${T('prev')}</button>
      <span>${T('pageOf', { p: Ld.page, n: Ld.pages })}</span>
      <button class="btn" data-pg="${Ld.page + 1}" ${Ld.page >= Ld.pages ? 'disabled' : ''}>${T('next')}</button>
      <button class="btn" data-pg="${Ld.pages}" ${Ld.page >= Ld.pages ? 'disabled' : ''}>»</button>
    </div>` : ''}
  </section>`;
}

// O Antigravity não deixa o painel navegar até uma conversa; o ícone de olho mostra os detalhes aqui.
function findConv(id) {
  const pools = [state.data?.top || [], list.data?.items || []];
  for (const p of pools) { const c = p.find((x) => x.id === id); if (c) return c; }
  return null;
}
function copyText(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  fallbackCopy(text);
  return Promise.resolve();
}
function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } catch {}
  ta.remove();
}
function openConv(id) {
  const c = findConv(id);
  const a = (state.data?.sentAlerts || []).filter((x) => x.conv === id);
  const title = titleOf(c?.title || a[0]?.title, c || a[0]) || T('convFallback');
  const row = (k, v) => `<div class="mrow"><span class="muted">${k}</span><b>${v}</b></div>`;
  const html = `<div class="modal-bg" id="mbg"><div class="modal" role="dialog">
    <div class="sh"><h2>${esc(title)}</h2><button class="btn" id="mclose">${T('close')}</button></div>
    ${c ? `
      <p class="muted sm">${esc(T('lastActivity', { proj: projName(c.proj), d: dt(c.last) }))}</p>
      ${row(T('mainModel'), `<span class="tag ${TIER[c.tier]}">${tierName(c.tier)}</span> ${esc(formatModelName(c.model))}`)}
      ${row(T('taskType'), esc(catName(c.cat)))}
      ${row(T('complexity'), T(`cx_${c.complexity}`))}
      ${row(T('modelCalls'), c.calls)}
      ${row(T('tokensTotal'), fmt(c.tot))}
      ${row(T('noCacheRow'), `${fmt(c.i + c.o)} <span class="muted sm">(${fmt(c.i)} in · ${fmt(c.o)} out)</span>`)}
      ${row(T('cacheRow'), `${fmt(c.k)} <span class="muted sm">${T('cacheOfCtx', { p: pc(c.k / ((c.i + c.k) || 1)) })}</span>`)}
      ${row(T('maxCtx'), fmt(c.maxCtx))}
      ${row(T('fileEdits'), `${c.edits}${c.rework >= 6 ? ` <span class="warnc">${T('oneFileEdited', { n: c.rework })}</span>` : ''}`)}
      <div class="mt"><button class="btn" id="copyHandoff">${T('copyHandoff')}</button></div>
    ` : `<p class="muted">${T('noDetails')}</p>`}
    ${a.length ? `<h2 class="mt">${T('alertsInConv')}</h2>${a.map((x) => `<div class="alert medio sm">${dt(x.t)} · ${esc(x.text.replace(/\*\*/g, '').replace(/^[🔴🟡]\s*QuotaGuard\s*·\s*/u, ''))}</div>`).join('')}` : ''}
    <p class="muted sm mt">${T('howToOpen')}</p>
  </div></div>`;
  document.body.insertAdjacentHTML('beforeend', html);
  const close = () => document.getElementById('mbg')?.remove();
  document.getElementById('mclose').onclick = close;
  const ch = document.getElementById('copyHandoff');
  if (ch && c) ch.onclick = () => {
    const txt = T('handoffTemplate', { title, proj: projName(c.proj), cat: catName(c.cat), calls: c.calls, ctx: fmt(c.maxCtx) });
    copyText(txt).then(() => toast(T('handoffCopied')));
  };
  document.getElementById('mbg').onclick = (e) => { if (e.target.id === 'mbg') close(); };
  document.addEventListener('keydown', function esc1(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc1); } });
}
const ago = (iso) => {
  if (!iso) return T('cl_never');
  const s = (Date.now() - Date.parse(iso)) / 1000;
  const rtf = new Intl.RelativeTimeFormat(LOC(), { numeric: 'auto' });
  const rel = s < 60 ? rtf.format(0, 'second') : s < 3600 ? rtf.format(-Math.round(s / 60), 'minute') : s < 86400 ? rtf.format(-Math.round(s / 3600), 'hour') : rtf.format(-Math.round(s / 86400), 'day');
  return T('cl_sent', { t: rel });
};

// Consumo dos membros do grupo (ciclo semanal da cota), vindo do QuotaVisor.
function membersSection(g) {
  if (!g) return '';
  if (!g.ok) return g.error === 'offline' ? '' : `<section class="card qcompact"><span class="muted sm">${esc(T('gm_err', { e: g.error }))}</span></section>`;
  const ms = g.members || [];
  const tot = ms.reduce((s, m) => s + (m.tokens || 0), 0) || 1;
  const max = Math.max(1, ...ms.map((m) => m.tokens || 0));
  const when = (iso) => new Date(iso).toLocaleString(LOC(), { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const range = g.resets_at
    ? T('gm_cycle', { from: when(g.since), to: when(g.resets_at) })
    : (g.periodo === 'hoje' || (g.periodo === 'tudo' && !g.days)) && g.since
      ? T('gm_since', { from: when(g.since) })
      : g.days === 1
        ? T('gm_24h')
        : T('gm_days', { n: g.days || 7 });
  const qp = (v, lbl) => v == null ? '' : `<span class="qp ${v <= 10 ? 'crit' : v <= 25 ? 'warn' : ''}">${lbl} <b>${Math.round(v)}%</b></span>`;
  return `<section class="card">
    <div class="sh"><h2>${T('gm_title', { g: g.group || '' })}</h2>
      <span class="muted sm">${esc(range)}</span></div>
    ${ms.length ? `<ol class="off">${ms.map((m, i) => `
      <li class="${m.me ? 'me' : ''}">
        <span class="rk">${i + 1}</span>
        <div class="oc">
          <div class="ot"><span class="name">${esc(m.name)}</span>${m.me ? `<span class="badge baixo">${T('gm_you')}</span>` : ''}${qp(m.weekly, T('pill_weekly'))}${qp(m.h5, T('pill_5h'))}</div>
          <div class="track"><div class="fill" style="width:${((m.tokens || 0) / max) * 100}%"></div></div>
          <div class="muted sm">${m.calls || 0} ${esc(T('c_calls').toLowerCase())}${m.last ? ` · ${esc(T('gm_last', { d: dt(m.last) }))}` : ''}</div>
        </div>
        <div class="ov"><b>${fmt(m.tokens || 0)}</b><span class="muted sm">${pc((m.tokens || 0) / tot)}</span></div>
      </li>`).join('')}</ol>` : `<p class="muted">${T('noData')}</p>`}
  </section>`;
}

// Card "Conectar a um grupo" (QuotaVisor). Fechado por padrão até a pessoa conectar.
function groupSection(c) {
  if (!c) return '';
  const err = state.cloudErr ? `<div class="alert medio">${esc(state.cloudErr)}</div>` : '';
  const form = `
      <div class="clform">
        <input id="clKey" type="password" autocomplete="off" spellcheck="false" placeholder="${esc(T('cl_ph'))}">
        <button class="btn primary" id="clConnect" ${state.cloudBusy ? 'disabled' : ''}>${state.cloudBusy ? T('cl_connecting') : T('cl_connect')}</button>
      </div>`;
  if (c.connected && !c.revoked) {
    return `<section class="card qcompact"><div class="clrow">
      <span class="cldot ${c.lastError ? 'warn' : ''}"></span>
      <span><b>${T('cl_on')}</b> <span class="muted sm">· ${esc(T('cl_key', { k: c.prefix }))}${c.email ? ` · ${esc(c.email)}` : ''} · ${esc(ago(c.lastOk))}${c.otherAccounts ? ` · ${esc(T('cl_others', { n: c.otherAccounts }))}` : ''}</span></span>
      <span class="clact"><button class="link u" id="clSync" ${state.cloudBusy ? 'disabled' : ''}>${T('cl_sync')}</button>
      <button class="link u" id="clOpen">${T('cl_open')}</button>
      <button class="link u" id="clOff">${T('cl_off')}</button></span></div>
      ${c.lastError ? `<p class="muted sm">${esc(T('cl_offline'))}</p>` : ''}${err}</section>`;
  }
  const open = state.cloudOpen || c.revoked || c.paused;
  return `<section class="card qcompact">
    <button class="qline" id="clToggle"><span class="qtitle">👥 ${T('cl_title')}</span> ${c.paused ? `<span class="qp crit"><b>${T('cl_pausedTag')}</b></span>` : `<span class="qp">${T('cl_tag')}</span>`}<span class="qchev">${open ? '▲' : '▼'}</span></button>
    ${open ? `<div class="mt">
      ${c.revoked ? `<div class="alert medio">${esc(T('cl_revoked'))}</div>` : ''}
      ${c.paused ? `<div class="alert alto">${esc(T('cl_paused', { email: c.account, n: c.otherAccounts }))}</div>` : ''}
      <p class="muted">${esc(T('cl_pitch'))} <button class="link u" id="clOpen">${T('cl_open')}</button></p>
      ${form}${err}
      <p class="muted sm">${esc(T('cl_sends'))}</p>
    </div>` : ''}
  </section>`;
}

async function cloud(acao, chave) {
  state.cloudBusy = true; state.cloudErr = ''; render();
  const r = await direct('nuvem', { acao, chave, periodo: state.periodo });
  state.cloudBusy = false;
  const res = r.data?.cloudResult;
  if (!r.ok) state.cloudErr = r.error;
  else if (res && res.ok === false) state.cloudErr = T(`cl_err_${res.error}`);
  else if (acao === 'conectar') { state.cloudOpen = false; state.clKeep = null; toast(T('cl_ok')); }
  else if (acao === 'sincronizar' && res?.ok) toast(T('cl_synced'));
  render();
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
  document.querySelectorAll('button.dismiss').forEach((b) => b.onclick = () => { state.dismissed.add(b.dataset.dismiss); render(); });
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
  const ls = $('#langSel'); if (ls) ls.onchange = () => call('configurar', { idioma: ls.value, periodo: state.periodo }).then(() => { if (list.open) loadList(); });
  const ct = $('#clToggle'); if (ct) ct.onclick = () => { state.cloudOpen = !state.cloudOpen; state.cloudErr = ''; render(); };
  const ck = $('#clKey'); const cc = $('#clConnect');
  if (ck && state.clKeep) { ck.value = state.clKeep.v; if (state.clKeep.f) ck.focus(); }
  if (cc) cc.onclick = () => cloud('conectar', ck?.value || '');
  if (ck) ck.onkeydown = (e) => { if (e.key === 'Enter') cloud('conectar', ck.value); };
  const cs = $('#clSync'); if (cs) cs.onclick = () => cloud('sincronizar');
  const co = $('#clOff'); if (co) co.onclick = () => { if (confirm(T('cl_confirm_off'))) cloud('desconectar'); };
  const cop = $('#clOpen'); if (cop) cop.onclick = () => app.openLink({ url: state.data?.cloud?.appUrl || 'https://quotavisor.pages.dev/app/' }).catch(() => toast(state.data?.cloud?.appUrl || ''));
  const cu = $('#chkUpd'); if (cu) cu.onclick = async () => {
    state.upd = { checking: true }; render();
    const r = await direct('atualizar', { acao: 'checar', periodo: state.periodo });
    state.upd = null;
    const u = r.data?.update;
    if (u && !u.available) toast(u.offline ? T('updateOffline') : T('upToDate', { v: u.current }));
    render();
  };
  const du = $('#doUpdate'); if (du) du.onclick = async () => {
    state.upd = { busy: true }; render();
    const r = await direct('atualizar', { acao: 'aplicar', periodo: state.periodo });
    state.upd = r.ok && r.data?.updateResult ? { done: r.data.updateResult.after } : { error: r.error || '?' };
    render();
  };
}

render();
await app.connect();
theme(app.getHostContext());
// Aberto pelo menu "+" ou pela barra lateral chega sem resultado: busca sozinho.
setTimeout(() => { if (!state.data && !state.loading) call('dados', { periodo: state.periodo }); }, 600);
