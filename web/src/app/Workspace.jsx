import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import { t, errText, locale } from './i18n.js';
import { useGroups, seatSplit, currentMonthKey, shiftMonthKey, fmtMonthKey } from './groups.js';
import { GroupFields, groupParams } from './Home.jsx';
import { JoinRequests } from './Market.jsx';
import {
  ErrorBox, CopyButton, fmtDate, fmtMoney, timeAgo,
  Icon, Avatar, GroupIcon, GroupStatusPill, Modal, Dropdown,
} from './ui.jsx';

export default function Workspace({ id, tab, userId }) {
  const { reload: reloadGroups } = useGroups();
  const [ws, setWs] = useState(null);
  const [members, setMembers] = useState([]);
  const [invites, setInvites] = useState([]);
  const [missing, setMissing] = useState(false);
  const [inviting, setInviting] = useState(false);

  const me = members.find((m) => m.user_id === userId);
  const role = me?.role || 'member';
  const isAdmin = role === 'owner' || role === 'admin';

  const reload = useCallback(async () => {
    const [{ data: w }, { data: m }] = await Promise.all([
      supabase.from('workspaces').select('id, name, plan, status, max_members, owner_pays, billing_day, payment_info, subscription_name, monthly_price, currency, color, category, is_listed, description').eq('id', id).maybeSingle(),
      supabase.from('workspace_members').select('id, user_id, display_name, role, status, created_at').eq('workspace_id', id).eq('status', 'active').order('created_at'),
    ]);
    if (!w) return setMissing(true);
    setWs(w);
    setMembers(m || []);
    const mine = (m || []).find((x) => x.user_id === userId);
    const admin = mine && mine.role !== 'member';
    const inv = admin
      ? await supabase.from('workspace_invites').select('id, email, role, created_at')
          .eq('workspace_id', id).is('accepted_at', null).is('revoked_at', null).order('created_at')
      : { data: [] };
    setInvites(inv.data || []);
  }, [id, userId]);
  useEffect(() => { reload(); }, [reload]);

  const reloadAll = useCallback(async () => { await Promise.all([reload(), reloadGroups()]); }, [reload, reloadGroups]);

  if (missing) { location.hash = '#/'; return null; }
  if (!ws) return <div className="muted">{t('loading')}</div>;

  const tabs = [['overview', 'chart'], ['usage', 'activity'], ['billing', 'wallet'], ['members', 'users'], ...(isAdmin ? [['settings', 'settings']] : [])];
  const cur = tabs.some(([k]) => k === tab) ? tab : 'overview';
  const used = members.length + invites.length;
  const free = Math.max(0, ws.max_members - used);
  const { perSeat } = seatSplit(ws);

  return (
    <div className="stack">
      <a className="back-link" href="#/"><Icon name="back" size={16} />{t('back_groups')}</a>
      <div className="ws-head">
        <GroupIcon name={ws.name} color={ws.color} size={56} />
        <div className="ws-title">
          <div className="ws-name"><h1>{ws.name}</h1><GroupStatusPill status={ws.status} free={free} /></div>
          <p className="muted">
            {ws.subscription_name && <><b>{ws.subscription_name}</b> · </>}
            {t('seats', { used, max: ws.max_members })}
            {perSeat != null && <> · {t('per_seat', { v: fmtMoney(perSeat, ws.currency) })}</>}
            {' · '}{t('role_' + role)}
          </p>
        </div>
        <div className="ws-actions">
          {isAdmin
            ? <button className="btn btn-primary" onClick={() => setInviting(true)}><Icon name="plus" size={17} />{t('invite_member')}</button>
            : ws.is_listed && <a className="btn btn-ghost" href={`#/g/${id}`}><Icon name="compass" size={17} />{t('view_showcase')}</a>}
        </div>
      </div>

      <nav className="tabs">
        {tabs.map(([k, ic]) => <a key={k} href={`#/w/${id}/${k}`} className={cur === k ? 'on' : ''}><Icon name={ic} size={16} />{t('tab_' + k)}</a>)}
      </nav>

      {cur === 'overview' && <Overview ws={ws} members={members} used={used} free={free} isAdmin={isAdmin} onInvite={() => setInviting(true)} />}
      {cur === 'usage' && <Usage ws={ws} members={members} me={me} isAdmin={isAdmin} />}
      {cur === 'billing' && <Billing ws={ws} members={members} me={me} isAdmin={isAdmin} />}
      {cur === 'members' && <Members ws={ws} members={members} invites={invites} me={me} role={role}
        reload={reloadAll} onInvite={() => setInviting(true)} />}
      {cur === 'settings' && isAdmin && <Settings ws={ws} seatsUsed={used} reload={reloadAll} />}

      {inviting && <InviteModal ws={ws} role={role} onClose={() => setInviting(false)} onDone={reloadAll} />}
    </div>
  );
}

// ------------------------------------------------------------------ visão geral (controle de cotas)

function Overview({ ws, members, used, free, isAdmin, onInvite }) {
  const { perSeat, price, paying, ownerPays, additional } = seatSplit(ws);
  const sorted = useMemo(() => [...members].sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : 0)), [members]);

  return (
    <div className="stack">
      <div className="kpis">
        <Kpi icon="users" tone="teal" label={t('k_seats')} value={`${used}/${ws.max_members}`} />
        <Kpi icon="plus" tone={free > 0 ? 'ok' : 'slate'} label={t('k_free_seats')} value={free} />
        <Kpi icon="wallet" tone="indigo" label={t('mk_per_seat')} value={perSeat != null ? fmtMoney(perSeat, ws.currency) : t('mk_price_free')} />
        <Kpi icon="briefcase" tone="violet" label={t('k_monthly_total')} value={price != null ? fmtMoney(price, ws.currency) : '—'} />
      </div>

      <div className="split-2">
        <div className="card stack">
          <div className="card-head">
            <h3>{t('ov_split_title')}</h3>
            {ws.is_listed
              ? <a className="pill ok" href={`#/g/${ws.id}`}>{t('card_listed')}</a>
              : <span className="pill none">{t('card_private')}</span>}
          </div>
          <dl className="facts compact">
            <dt>{t('subscription')}</dt><dd>{ws.subscription_name || '—'}</dd>
            <dt>{t('category')}</dt><dd>{t('cat_' + ws.category)}</dd>
            <dt>{t('max_members')}</dt><dd>{ws.max_members} <span className="muted small">({t('seats_breakdown', { add: additional })})</span></dd>
            <dt>{t('split_mode')}</dt><dd>{ownerPays ? t('split_all_short', { n: paying }) : t('split_exempt_short', { n: paying })}</dd>
            <dt>{t('billing_day')}</dt><dd>{ws.billing_day ? t('billing_day_val', { d: ws.billing_day }) : '—'}</dd>
          </dl>
          {ws.description ? (
            <div className="desc-box">
              <span className="field-label">{t('description')}</span>
              <p className="gp-desc">{ws.description}</p>
            </div>
          ) : isAdmin && (
            <p className="muted small">{t('ov_no_desc')} <a href={`#/w/${ws.id}/settings`}>{t('ov_add_desc')}</a></p>
          )}
        </div>

        <div className="card stack">
          <div className="card-head">
            <h3>{t('tab_members')}</h3>
            <a className="link small" href={`#/w/${ws.id}/members`}>{t('manage_seats')}</a>
          </div>
          <div className="pool">
            {sorted.map((m) => {
              const exempt = m.role === 'owner' && !ownerPays;
              return (
                <div className="seat-mini" key={m.id}>
                  <Avatar name={m.display_name} size={36} />
                  <div className="seat-main">
                    <div className="seat-name">
                      <b>{m.display_name}</b>
                      <span className={'tag role-' + m.role}>{t('role_' + m.role)}</span>
                    </div>
                  </div>
                  {perSeat != null && (
                    <span className="small muted">{exempt ? t('seat_exempt') : fmtMoney(perSeat, ws.currency)}</span>
                  )}
                </div>
              );
            })}
          </div>
          {isAdmin && free > 0 && (
            <button className="btn btn-ghost full" onClick={onInvite}><Icon name="plus" size={16} />{t('invite_member')}</button>
          )}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ uso & cota (QuotaGuard)

const fmtWhen = (iso) => new Date(iso).toLocaleString(locale(), { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const timeLeft = (iso) => {
  const h = Math.max(0, (Date.parse(iso) - Date.now()) / 36e5);
  return h >= 24 ? `${Math.floor(h / 24)}d ${Math.round(h % 24)}h` : `${Math.round(h)}h`;
};
const fmtTok = (n) => {
  const v = Number(n) || 0;
  if (v >= 1e9) return (v / 1e9).toFixed(1) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(1) + 'k';
  return String(v);
};

const quotaTone = (pct) => (pct > 40 ? 'ok' : pct > 15 ? 'warn' : 'bad');

function Usage({ ws, members, me, isAdmin }) {
  const [days, setDays] = useState('cycle'); // 'cycle' = desde a última renovação semanal da cota
  const [cycle, setCycle] = useState(null);  // { since, reset }
  const [groupKey, setGroupKey] = useState('');
  const [usage, setUsage] = useState([]);
  const [quotas, setQuotas] = useState([]);
  const [tokens, setTokens] = useState([]);
  const [groupTokens, setGroupTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [label, setLabel] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newGroupKey, setNewGroupKey] = useState('');
  const [groupKeyErr, setGroupKeyErr] = useState('');
  const [groupCopied, setGroupCopied] = useState(false);
  const [busyKey, setBusyKey] = useState(false);
  const [busyGroupKey, setBusyGroupKey] = useState(false);

  const memberIds = useMemo(() => members.map((m) => m.id), [members]);
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const qRes = await supabase.rpc('qv_quota_latest', { p_workspace_id: ws.id });
    // Ciclo semanal: renovação semanal futura mais citada pelos membros (a família divide a mesma).
    const votes = new Map();
    for (const q of qRes.data || []) {
      if (q.window_kind !== 'weekly' || !q.resets_at || Date.parse(q.resets_at) <= Date.now()) continue;
      const k = new Date(Math.round(Date.parse(q.resets_at) / 6e4) * 6e4).toISOString();
      votes.set(k, (votes.get(k) || 0) + 1);
    }
    const reset = [...votes.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] || null;
    const since = reset ? new Date(Date.parse(reset) - 7 * 864e5).toISOString() : new Date(Date.now() - 7 * 864e5).toISOString();
    setCycle({ since, reset });
    const [uRes, tRes, gtRes, gkRes] = await Promise.all([
      days === 'cycle'
        ? supabase.rpc('qv_usage_since', { p_workspace_id: ws.id, p_since: since, p_tz: tz })
        : supabase.rpc('qv_usage_daily', { p_workspace_id: ws.id, p_days: days, p_tz: tz }),
      memberIds.length
        ? supabase.from('member_tokens')
            .select('id, member_id, label, token_prefix, created_at, last_used_at, revoked_at')
            .in('member_id', memberIds)
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      isAdmin
        ? supabase.from('workspace_tokens')
            .select('id, label, token_prefix, created_at, last_used_at, revoked_at')
            .eq('workspace_id', ws.id)
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      isAdmin ? supabase.rpc('qv_get_group_token', { p_workspace_id: ws.id }) : Promise.resolve({ data: null, error: null }),
    ]);
    setLoading(false);
    const err = uRes.error || qRes.error || tRes.error || gtRes.error;
    if (err) setError(errText(err));
    setUsage(uRes.data || []);
    setQuotas(qRes.data || []);
    setTokens(tRes.data || []);
    setGroupTokens(gtRes.data || []);
    setGroupKey(gkRes.data || '');
  }, [ws.id, days, memberIds, isAdmin]);

  useEffect(() => { load(); }, [load]);

  const stats = useMemo(() => {
    let total = 0, uncached = 0, calls = 0;
    const byMember = new Map();
    const byModel = new Map();
    for (const r of usage) {
      const inp = Number(r.input_tokens) || 0;
      const out = Number(r.output_tokens) || 0;
      const cache = Number(r.cache_tokens) || 0;
      const c = Number(r.calls) || 0;
      const sum = inp + out + cache;
      total += sum; uncached += inp + out; calls += c;
      const m = byMember.get(r.member_id) || { total: 0, uncached: 0, calls: 0 };
      m.total += sum; m.uncached += inp + out; m.calls += c;
      byMember.set(r.member_id, m);
      byModel.set(r.model, (byModel.get(r.model) || 0) + sum);
    }
    const memberRows = [...byMember.entries()].sort((a, b) => b[1].total - a[1].total);
    const modelRows = [...byModel.entries()].sort((a, b) => b[1] - a[1]);
    return { total, uncached, calls, memberRows, modelRows };
  }, [usage]);

  const quotaByMember = useMemo(() => {
    const map = new Map();
    for (const q of quotas) {
      const list = map.get(q.member_id) || [];
      list.push(q);
      map.set(q.member_id, list);
    }
    return map;
  }, [quotas]);

  const lowestQuota = useMemo(() => {
    if (!quotas.length) return null;
    return Math.min(...quotas.map((q) => Number(q.remaining_pct) || 0));
  }, [quotas]);

  async function createKey(e) {
    e.preventDefault();
    setBusyKey(true); setError(''); setNewKey('');
    const { data, error } = await supabase.rpc('qv_create_token', { p_workspace_id: ws.id, p_label: label.trim() || null });
    setBusyKey(false);
    if (error) return setError(errText(error));
    setNewKey(data || '');
    setLabel('');
    await load();
  }

  async function revokeKey(id) {
    setError('');
    const { error } = await supabase.rpc('qv_revoke_token', { p_token_id: id });
    if (error) return setError(errText(error));
    await load();
  }

  // Prompt curto: as instruções (Node, npx.cmd no Windows, instalação sem git) ficam no AGENTS.md do repositório.
  const buildGroupPrompt = (key) => {
    if (!key) return '';
    const doc = 'https://raw.githubusercontent.com/alexrocha161010/quotaguard/main/AGENTS.md';
    return locale().startsWith('pt')
      ? `Instale o plugin QuotaGuard seguindo as instruções de ${doc}\nMinha chave do grupo: ${key}`
      : `Install the QuotaGuard plugin following the instructions at ${doc}\nMy group key: ${key}`;
  };

  async function createGroupKey() {
    setBusyGroupKey(true); setGroupKeyErr(''); setNewGroupKey(''); setGroupCopied(false);
    const { data, error } = await supabase.rpc('qv_create_group_token', { p_workspace_id: ws.id, p_label: null });
    setBusyGroupKey(false);
    if (error) return setGroupKeyErr(errText(error));
    const key = data || '';
    setNewGroupKey(key);
    try {
      await navigator.clipboard.writeText(buildGroupPrompt(key));
      setGroupCopied(true);
    } catch {}
    await load();
  }

  async function revokeGroupKey(id) {
    setGroupKeyErr('');
    const { error } = await supabase.rpc('qv_revoke_group_token', { p_token_id: id });
    if (error) return setGroupKeyErr(errText(error));
    await load();
  }

  const shownGroupKey = newGroupKey || groupKey;
  const groupPrompt = useMemo(() => buildGroupPrompt(shownGroupKey), [shownGroupKey]);

  const maxMemberTok = stats.memberRows[0]?.[1].total || 1;
  const maxModelTok = stats.modelRows[0]?.[1] || 1;
  const topUser = useMemo(() => {
    const first = stats.memberRows[0];
    if (!first) return '—';
    const name = memberMap.get(first[0])?.display_name || '—';
    const pct = stats.total ? Math.round((first[1].total / stats.total) * 100) : 0;
    return `${name} (${pct}%)`;
  }, [stats, memberMap]);

  // Ranking unificado: junta uso + cota (5h e semanal) em 1 linha por membro.
  const ranking = useMemo(() => {
    const ids = new Set([
      ...stats.memberRows.map(([id]) => id),
      ...quotaByMember.keys(),
    ]);
    return [...ids]
      .map((id) => {
        const u = stats.memberRows.find(([mid]) => mid === id)?.[1] || { total: 0, uncached: 0, calls: 0 };
        const qList = quotaByMember.get(id) || [];
        const q5h = qList.find((x) => x.window_kind === '5h');
        const qWk = qList.find((x) => x.window_kind === 'weekly');
        return { id, m: memberMap.get(id), ...u, q5h, qWk };
      })
      .sort((a, b) => b.total - a.total || b.calls - a.calls);
  }, [stats.memberRows, quotaByMember, memberMap]);

  return (
    <div className="stack">
      <div className="toolbar">
        <div className="month-nav">
          {['cycle', 7, 30, 90].map((d) => (
            <button key={d} type="button" className={'btn btn-sm ' + (days === d ? 'btn-primary' : 'btn-ghost')} onClick={() => setDays(d)}>
              {d === 'cycle' ? t('us_cycle') : t('us_days', { d })}
            </button>
          ))}
        </div>
        {days === 'cycle' && cycle && (
          <span className="muted small">
            {cycle.reset
              ? t('us_cycle_range', { from: fmtWhen(cycle.since), to: fmtWhen(cycle.reset), left: timeLeft(cycle.reset) })
              : t('us_cycle_unknown')}
          </span>
        )}
        <button type="button" className="btn btn-sm btn-ghost" onClick={load} disabled={loading}>
          <Icon name="refresh" size={15} />{t('us_refresh')}
        </button>
      </div>

      <ErrorBox error={error} />

      <div className="kpis">
        <Kpi icon="zap" tone="teal" label={t('us_total_tokens')} value={fmtTok(stats.total)} />
        <Kpi icon="users" tone="indigo" label={t('us_top_user')} value={topUser} />
        <Kpi icon="activity" tone="violet" label={t('us_calls')} value={stats.calls.toLocaleString(locale())} />
        <Kpi icon="gauge" tone={lowestQuota == null ? 'slate' : quotaTone(lowestQuota)} label={t('us_quota_low')} value={lowestQuota != null ? `${Math.round(lowestQuota)}%` : '—'} />
      </div>

      <div className="split-2">
        <div className="card table-card">
          <h3>{t('us_ranking_title')}</h3>
          {ranking.length === 0 ? (
            <p className="muted small">{t('us_no_data')}</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{t('us_col_member')}</th>
                    <th className="num">{t('us_col_tokens')}</th>
                    <th className="num">{t('us_col_calls')}</th>
                    <th className="num">{t('us_col_5h')}</th>
                    <th className="num">{t('us_col_weekly')}</th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.map((r, idx) => {
                    const share = stats.total ? Math.round((r.total / stats.total) * 100) : 0;
                    const barW = Math.round((r.total / maxMemberTok) * 100);
                    const p5 = r.q5h ? Math.round(Number(r.q5h.remaining_pct) || 0) : null;
                    const pw = r.qWk ? Math.round(Number(r.qWk.remaining_pct) || 0) : null;
                    return (
                      <tr key={r.id}>
                        <td className="muted">{idx + 1}</td>
                        <td>
                          <div className="seat-mini">
                            <Avatar name={r.m?.display_name || '?'} size={30} />
                            <div>
                              <b>{r.m?.display_name || '—'}</b>
                              {share > 0 && <div className="muted small">{t('us_share_of_group', { pct: share })}</div>}
                            </div>
                          </div>
                        </td>
                        <td className="num" style={{ minWidth: 120 }}>
                          <div><b>{fmtTok(r.total)}</b></div>
                          <div className="meter thin brand" style={{ marginTop: 4 }}><i style={{ width: `${barW}%` }} /></div>
                        </td>
                        <td className="num">{r.calls.toLocaleString(locale())}</td>
                        <td className="num">
                          {p5 != null ? <span className={'pill ' + quotaTone(p5)}>{p5}%</span> : <span className="muted">—</span>}
                        </td>
                        <td className="num">
                          {pw != null ? <span className={'pill ' + quotaTone(pw)}>{pw}%</span> : <span className="muted">—</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card stack">
          <h3>{t('us_by_model')}</h3>
          {stats.modelRows.length === 0 ? (
            <p className="muted small">{t('us_no_data')}</p>
          ) : (
            <div className="models">
              {stats.modelRows.slice(0, 8).map(([model, v]) => {
                const pct = stats.total ? Math.round((v / stats.total) * 100) : 0;
                const w = Math.round((v / maxModelTok) * 100);
                return (
                  <div className="model-row" key={model}>
                    <div className="model-top">
                      <span>{model}</span>
                      <b>{fmtTok(v)} ({pct}%)</b>
                    </div>
                    <div className="meter thin brand"><i style={{ width: `${w}%` }} /></div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {isAdmin && (
        <div className="card stack">
          <div className="card-head">
            <div>
              <h3>{t('us_group_key_title')}</h3>
              <p className="muted small">{t('us_group_key_hint')}</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {shownGroupKey && <CopyButton text={groupPrompt} label={t('us_group_prompt_copy')} className="btn btn-primary" />}
              <button type="button" className={'btn ' + (shownGroupKey ? 'btn-ghost' : 'btn-primary')} onClick={createGroupKey} disabled={busyGroupKey}>
                <Icon name="sparkle" size={16} />{shownGroupKey ? t('us_group_key_new') : t('us_group_key_create')}
              </button>
            </div>
          </div>

          <ErrorBox error={groupKeyErr} />

          {shownGroupKey ? (
            <div className="stack">
              {groupCopied && <small className="saved"><Icon name="check" size={14} />{t('copied')}</small>}
              <div className="keybox big">
                <code style={{ whiteSpace: 'pre-wrap' }}>{groupPrompt}</code>
              </div>
            </div>
          ) : groupTokens.some((tk) => !tk.revoked_at) ? (
            <small className="muted">{t('us_group_key_old')}</small>
          ) : null}

          {groupTokens.length > 0 && (
            <div className="keys">
              {groupTokens.map((tk) => (
                <div className={'key-row' + (tk.revoked_at ? ' dim' : '')} key={tk.id}>
                  <Icon name="key" size={18} />
                  <div className="key-main">
                    <b>{tk.label || tk.token_prefix}</b>
                    <small className="muted mono">
                      {tk.token_prefix}… · {tk.revoked_at
                        ? t('us_key_revoked')
                        : tk.last_used_at
                          ? t('us_key_last_used', { d: timeAgo(tk.last_used_at) })
                          : t('us_key_never_used')}
                    </small>
                  </div>
                  {!tk.revoked_at && (
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => revokeGroupKey(tk.id)}>
                      <Icon name="trash" size={15} />{t('us_key_revoke')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="card stack">
        <div>
          <h3>{isAdmin ? t('us_personal_keys_title') : t('us_keys_title')}</h3>
          <p className="muted small">{t('us_keys_hint')}</p>
        </div>

        <form className="key-form" onSubmit={createKey}>
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} placeholder={t('us_key_label_ph')} />
          <button className="btn btn-primary" disabled={busyKey}><Icon name="key" size={16} />{t('us_key_create')}</button>
        </form>

        {newKey && (
          <div className="stack">
            <small className="muted">{t('us_key_once')}</small>
            <div className="keybox big">
              <code>{newKey}</code>
              <CopyButton text={newKey} className="btn btn-sm btn-primary" />
            </div>
          </div>
        )}

        {tokens.length > 0 && (
          <div className="keys">
            {tokens.map((tk) => {
              const owner = memberMap.get(tk.member_id);
              const canRevoke = !tk.revoked_at && (isAdmin || tk.member_id === me?.id);
              return (
                <div className={'key-row' + (tk.revoked_at ? ' dim' : '')} key={tk.id}>
                  <Icon name="key" size={18} />
                  <div className="key-main">
                    <b>{tk.label || tk.token_prefix} {owner && <span className="muted small">· {owner.display_name}</span>}</b>
                    <small className="muted mono">
                      {tk.token_prefix}… · {tk.revoked_at
                        ? t('us_key_revoked')
                        : tk.last_used_at
                          ? t('us_key_last_used', { d: timeAgo(tk.last_used_at) })
                          : t('us_key_never_used')}
                    </small>
                  </div>
                  {canRevoke && (
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => revokeKey(tk.id)}>
                      <Icon name="trash" size={15} />{t('us_key_revoke')}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ cobranças mensais

function Billing({ ws, members, me, isAdmin }) {
  const [month, setMonth] = useState(currentMonthKey);
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('seat_payments')
      .select('id, member_id, status, amount, paid_at, note')
      .eq('workspace_id', ws.id)
      .eq('month_key', month);
    if (error) setError(errText(error));
    setRows(data || []);
  }, [ws.id, month]);
  useEffect(() => { load(); }, [load]);

  const { perSeat, ownerPays } = seatSplit(ws);
  const payMap = useMemo(() => new Map(rows.map((r) => [r.member_id, r])), [rows]);
  const payingMembers = useMemo(() => members.filter((m) => !(m.role === 'owner' && !ownerPays)), [members, ownerPays]);
  const paidCount = payingMembers.filter((m) => payMap.get(m.id)?.status === 'paid').length;
  const received = perSeat != null ? paidCount * perSeat : 0;
  const expected = perSeat != null ? payingMembers.length * perSeat : 0;

  async function togglePaid(m, nextStatus) {
    setBusy(m.id); setError('');
    const { error } = await supabase.rpc('qv_set_seat_payment', {
      p_workspace_id: ws.id, p_member_id: m.id, p_month_key: month, p_status: nextStatus,
      p_amount: perSeat != null ? Number(perSeat.toFixed(2)) : null,
    });
    setBusy(null);
    if (error) return setError(errText(error));
    await load();
  }

  const visibleMembers = isAdmin ? members : (me ? [me] : []);

  return (
    <div className="stack">
      <div className="toolbar">
        <div className="month-nav">
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setMonth(shiftMonthKey(month, -1))} aria-label={t('prev_month')}>
            <Icon name="back" size={15} />
          </button>
          <strong className="month-title">{fmtMonthKey(month, locale())}</strong>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setMonth(shiftMonthKey(month, 1))} aria-label={t('next_month')}>
            <Icon name="right" size={15} />
          </button>
        </div>
        {ws.billing_day && (
          <span className="tag soft"><Icon name="clock" size={14} /> {t('billing_day_val', { d: ws.billing_day })}</span>
        )}
      </div>

      {isAdmin && (
        <div className="kpis">
          <Kpi icon="check" tone="ok" label={t('k_received')} value={perSeat != null ? fmtMoney(received, ws.currency) : '—'} />
          <Kpi icon="wallet" tone="indigo" label={t('k_expected')} value={perSeat != null ? fmtMoney(expected, ws.currency) : '—'} />
          <Kpi icon="users" tone="teal" label={t('k_paid_seats')} value={`${paidCount}/${payingMembers.length}`} />
          <Kpi icon="clock" tone="violet" label={t('billing_day')} value={ws.billing_day ? t('billing_day_short', { d: ws.billing_day }) : '—'} />
        </div>
      )}

      {(ws.payment_info || isAdmin) && (
        <div className="card link-card">
          <span className="kpi-ico emerald"><Icon name="wallet" size={19} /></span>
          <div className="link-main">
            <b>{t('payment_info')}</b>
            {ws.payment_info ? (
              <div className="keybox"><code>{ws.payment_info}</code><CopyButton text={ws.payment_info} className="btn btn-sm btn-primary" /></div>
            ) : (
              <small className="muted">{t('payment_info_empty')} <a href={`#/w/${ws.id}/settings`}>{t('ov_add_desc')}</a></small>
            )}
          </div>
        </div>
      )}

      <ErrorBox error={error} />

      <div className="card">
        <div className="card-head">
          <h3>{isAdmin ? t('billing_members_title') : t('billing_my_title')}</h3>
          <span className="muted small">{perSeat != null ? t('per_seat', { v: fmtMoney(perSeat, ws.currency) }) : t('mk_price_free')}</span>
        </div>
        <div className="seats">
          {visibleMembers.map((m) => {
            const exempt = m.role === 'owner' && !ownerPays;
            const rec = payMap.get(m.id);
            const paid = rec?.status === 'paid';
            return (
              <div className="seat" key={m.id}>
                <Avatar name={m.display_name} size={42} />
                <div className="seat-main">
                  <div className="seat-name">
                    <b>{m.display_name}</b>{m.id === me?.id && <span className="muted"> ({t('you')})</span>}
                    <span className={'tag role-' + m.role}>{t('role_' + m.role)}</span>
                  </div>
                  <span className="small muted">
                    {exempt
                      ? t('seat_exempt')
                      : `${perSeat != null ? fmtMoney(perSeat, ws.currency) : t('mk_price_free')}${paid && rec?.paid_at ? ` · ${t('paid_at', { d: fmtDate(rec.paid_at) })}` : ''}`}
                  </span>
                </div>
                {exempt ? (
                  <span className="pill none">{t('seat_exempt_pill')}</span>
                ) : paid ? (
                  <span className="pill ok dot">{t('st_paid')}</span>
                ) : (
                  <span className="pill warn dot">{t('st_pending')}</span>
                )}
                {isAdmin && !exempt && (
                  <button type="button" className={'btn btn-sm ' + (paid ? 'btn-ghost' : 'btn-primary')} disabled={busy === m.id}
                    onClick={() => togglePaid(m, paid ? 'pending' : 'paid')}>
                    {paid ? t('mark_pending') : t('mark_paid')}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="alert-box info">
        <Icon name="send" size={17} />
        <span>{t('billing_future_plug')}</span>
      </div>
    </div>
  );
}

function Kpi({ icon, tone, label, value }) {
  return (
    <div className="card kpi">
      <span className={'kpi-ico ' + tone}><Icon name={icon} size={19} /></span>
      <div><span>{label}</span><strong>{value}</strong></div>
    </div>
  );
}

// ------------------------------------------------------------------ vagas & membros

function Members({ ws, members, invites, me, role, reload, onInvite }) {
  const isAdmin = role === 'owner' || role === 'admin';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn, args, after) => {
    setError(''); setBusy(true);
    const { error } = await supabase.rpc(fn, args);
    setBusy(false);
    if (error) { setError(errText(error)); return false; }
    await (after || reload)();
    return true;
  };

  const canRemove = (m) => m.role !== 'owner' && m.id !== me?.id && (role === 'owner' || (role === 'admin' && m.role === 'member'));
  const free = Math.max(0, ws.max_members - members.length - invites.length);
  const { perSeat, paying, ownerPays } = seatSplit(ws);
  const splitNote = !ownerPays
    ? [ws.subscription_name, t('split_exempt_note', { n: paying })].filter(Boolean).join(' · ')
    : (ws.subscription_name || '');

  return (
    <div className="stack">
      <ErrorBox error={error} />
      {isAdmin && <JoinRequests ws={ws} free={free} onChange={reload} />}
      {isAdmin && <InviteLinkCard ws={ws} />}
      {perSeat != null && (
        <div className="card price-card">
          <span className="kpi-ico emerald"><Icon name="wallet" size={19} /></span>
          <div>
            <b>{t('price_split_v', { v: fmtMoney(perSeat, ws.currency), total: fmtMoney(Number(ws.monthly_price), ws.currency) })}</b>
            {splitNote && <small className="muted">{splitNote}</small>}
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-head">
          <h3>{t('tab_members')}</h3>
          <span className="muted small">{t('seats', { used: members.length + invites.length, max: ws.max_members })}</span>
        </div>
        <div className="seats">
          {members.map((m) => {
            const exempt = m.role === 'owner' && !ownerPays;
            return (
              <div className="seat" key={m.id}>
                <Avatar name={m.display_name} size={44} />
                <div className="seat-main">
                  <div className="seat-name">
                    <b>{m.display_name}</b>{m.id === me?.id && <span className="muted"> ({t('you')})</span>}
                    <span className={'tag role-' + m.role}>{t('role_' + m.role)}</span>
                  </div>
                  {perSeat != null && (
                    <span className="small muted">
                      {exempt ? t('seat_exempt') : t('seat_share', { v: fmtMoney(perSeat, ws.currency) })}
                    </span>
                  )}
                </div>
                {(m.id === me?.id || isAdmin) && (
                  <Dropdown trigger={({ toggle }) => <button className="icon-btn" onClick={toggle} aria-label="menu"><Icon name="more" /></button>}>
                    <button className="dd-item" data-close disabled={busy} onClick={() => {
                      const n = prompt(t('rename'), m.display_name);
                      if (n && n.trim()) run('qv_rename_member', { p_member_id: m.id, p_name: n });
                    }}><Icon name="edit" />{t('rename')}</button>
                    {role === 'owner' && m.role !== 'owner' && (
                      <button className="dd-item" data-close disabled={busy}
                        onClick={() => run('qv_set_member_role', { p_member_id: m.id, p_role: m.role === 'admin' ? 'member' : 'admin' })}>
                        <Icon name="shield" />{m.role === 'admin' ? t('make_member') : t('make_admin')}
                      </button>
                    )}
                    {canRemove(m) && (
                      <button className="dd-item danger" data-close disabled={busy}
                        onClick={() => confirm(t('confirm_remove', { name: m.display_name })) && run('qv_remove_member', { p_member_id: m.id })}>
                        <Icon name="trash" />{t('remove')}
                      </button>
                    )}
                    {m.id === me?.id && m.role !== 'owner' && (
                      <button className="dd-item danger" data-close disabled={busy}
                        onClick={() => confirm(t('confirm_leave')) && run('qv_remove_member', { p_member_id: m.id }, async () => { await reload(); location.hash = '#/'; })}>
                        <Icon name="logout" />{t('leave')}
                      </button>
                    )}
                  </Dropdown>
                )}
              </div>
            );
          })}

          {invites.map((i) => (
            <div className="seat pending" key={i.id}>
              <span className="avatar free solid" style={{ width: 44, height: 44 }}><Icon name="mail" size={18} /></span>
              <div className="seat-main">
                <div className="seat-name"><b>{i.email}</b><span className="tag soft">{t('role_' + i.role)}</span></div>
                <span className="conn idle"><i />{t('seat_pending')} · {fmtDate(i.created_at)}</span>
              </div>
              <button className="btn btn-sm btn-ghost danger" disabled={busy}
                onClick={() => run('qv_revoke_invite', { p_invite_id: i.id })}>{t('revoke')}</button>
            </div>
          ))}

          {Array.from({ length: free }).map((_, i) => (
            isAdmin ? (
              <button className="seat free-seat" key={'f' + i} onClick={onInvite}>
                <span className="avatar free" style={{ width: 44, height: 44 }}><Icon name="plus" size={18} /></span>
                <div className="seat-main"><b>{t('seat_free')}</b><span className="link">+ {t('seat_invite')}</span></div>
              </button>
            ) : (
              <div className="seat free-seat static" key={'f' + i}>
                <span className="avatar free" style={{ width: 44, height: 44 }}><Icon name="plus" size={18} /></span>
                <div className="seat-main"><b>{t('seat_free')}</b></div>
              </div>
            )
          ))}
        </div>
      </div>
    </div>
  );
}

function useInviteLink(ws) {
  const [code, setCode] = useState('');
  useEffect(() => {
    supabase.rpc('qv_get_invite_code', { p_workspace_id: ws.id }).then(({ data }) => setCode(data || ''));
  }, [ws.id]);
  const reset = async () => {
    if (!confirm(t('confirm_reset_link'))) return;
    const { data } = await supabase.rpc('qv_reset_invite_code', { p_workspace_id: ws.id });
    if (data) setCode(data);
  };
  return { url: code ? `${location.origin}/app/#/join/${code}` : '', reset };
}

function InviteLinkCard({ ws }) {
  const { url, reset } = useInviteLink(ws);
  return (
    <div className="card link-card">
      <span className="kpi-ico indigo"><Icon name="link" size={19} /></span>
      <div className="link-main">
        <b>{t('invite_link')}</b>
        <small className="muted">{t('invite_link_hint')}</small>
        <div className="keybox"><code>{url || '…'}</code>{url && <CopyButton text={url} className="btn btn-sm btn-primary" />}</div>
      </div>
      <button className="btn btn-sm btn-ghost" onClick={reset}><Icon name="refresh" size={15} />{t('reset_link')}</button>
    </div>
  );
}

function InviteModal({ ws, role, onClose, onDone }) {
  const { url } = useInviteLink(ws);
  const [email, setEmail] = useState('');
  const [invRole, setInvRole] = useState('member');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  async function invite(e) {
    e.preventDefault();
    setBusy(true); setError(''); setOk('');
    const { error } = await supabase.rpc('qv_invite_member', { p_workspace_id: ws.id, p_email: email, p_role: invRole });
    setBusy(false);
    if (error) return setError(errText(error));
    setOk(t('invite_sent', { email })); setEmail('');
    onDone();
  }

  return (
    <Modal title={t('invite_title', { name: ws.name })} onClose={onClose} icon="users" width={520}>
      <div className="form">
        <div className="field">
          <span className="field-label"><Icon name="link" size={15} /> {t('invite_link')}</span>
          <div className="keybox"><code>{url || '…'}</code>{url && <CopyButton text={url} className="btn btn-sm btn-primary" />}</div>
          <small className="muted">{t('invite_link_hint')}</small>
        </div>
        <div className="divider"><span>{t('or')}</span></div>
        <form className="form" onSubmit={invite}>
          <span className="field-label"><Icon name="mail" size={15} /> {t('invite_by_email')}</span>
          <div className="row">
            <input type="email" required placeholder={t('email_ph')} value={email} onChange={(e) => setEmail(e.target.value)} aria-label={t('email')} />
            {role === 'owner' && (
              <select className="narrow-field" value={invRole} onChange={(e) => setInvRole(e.target.value)} aria-label={t('role')}>
                <option value="member">{t('role_member')}</option>
                <option value="admin">{t('role_admin')}</option>
              </select>
            )}
          </div>
          <small className="muted">{t('invite_hint')}</small>
          <ErrorBox error={error} />
          {ok && <div className="alert-box ok"><Icon name="check" size={16} />{ok}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>{t('close')}</button>
            <button className="btn btn-primary" disabled={busy}><Icon name="mail" size={16} />{t('invite_btn')}</button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ configurações

function Settings({ ws, seatsUsed, reload }) {
  const [v, setV] = useState({
    name: ws.name, subscription: ws.subscription_name || '', price: ws.monthly_price ?? '', currency: ws.currency, color: ws.color,
    category: ws.category, seats: ws.max_members, ownerPays: ws.owner_pays !== false,
    billingDay: ws.billing_day ?? '', paymentInfo: ws.payment_info || '',
    listed: ws.is_listed, description: ws.description || '',
  });
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    setError(''); setOk(false); setBusy(true);
    const { error } = await supabase.rpc('qv_update_workspace', {
      ...groupParams(v),
      p_workspace_id: ws.id,
      p_clear_billing_day: v.billingDay === '' || v.billingDay == null,
    });
    setBusy(false);
    if (error) return setError(errText(error));
    setOk(true); reload();
  }

  return (
    <div className="split-2 settings">
      <form className="card form pad-lg" onSubmit={save}>
        <h2>{t('settings_title')}</h2>
        <GroupFields v={v} set={setV} seatsMin={Math.max(2, seatsUsed)} />
        <ErrorBox error={error} />
        <div className="row-end">
          {ok && <span className="saved"><Icon name="check" size={15} />{t('adm_saved')}</span>}
          <button className="btn btn-primary" disabled={busy}>{t('save')}</button>
        </div>
      </form>
      <div className="card pad-lg">
        <h2>{t('plan_info')}</h2>
        <dl className="facts">
          <dt>{t('plan')}</dt><dd><span className="tag">{t('plan_' + ws.plan)}</span></dd>
          <dt>{t('max_members')}</dt><dd>{ws.max_members} <span className="muted small">({t('seats_breakdown', { add: Math.max(0, ws.max_members - 1) })})</span></dd>
          <dt>{t('split_mode')}</dt><dd>{ws.owner_pays === false ? t('split_exempt_short', { n: Math.max(1, ws.max_members - 1) }) : t('split_all_short', { n: ws.max_members })}</dd>
        </dl>
        <p className="muted small">{t('plan_info_hint')}</p>
      </div>
    </div>
  );
}
