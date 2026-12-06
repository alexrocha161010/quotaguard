import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import { t, errText } from './i18n.js';
import { useGroups, seatSplit } from './groups.js';
import { GroupFields, groupParams } from './Home.jsx';
import { JoinRequests } from './Market.jsx';
import {
  ErrorBox, QuotaPill, CopyButton, DailyChart, fmtNum, fmtDate, fmtMoney, timeAgo, modelLabel,
  Icon, Avatar, GroupIcon, StatusPill, Modal, Dropdown, Empty,
} from './ui.jsx';

export default function Workspace({ id, tab, userId }) {
  const { groups, reload: reloadGroups } = useGroups();
  const [ws, setWs] = useState(null);
  const [everyone, setEveryone] = useState([]); // inclui removidos: nomes no histórico de uso e chaves
  const [tokens, setTokens] = useState([]);
  const [invites, setInvites] = useState([]);
  const [missing, setMissing] = useState(false);
  const [inviting, setInviting] = useState(false);

  const members = useMemo(() => everyone.filter((x) => x.status === 'active'), [everyone]);
  const me = members.find((m) => m.user_id === userId);
  const role = me?.role || 'member';
  const isAdmin = role === 'owner' || role === 'admin';

  const reload = useCallback(async () => {
    const [{ data: w }, { data: m }] = await Promise.all([
      supabase.from('workspaces').select('id, name, plan, status, max_members, owner_pays, subscription_name, monthly_price, currency, color, category, is_listed, description').eq('id', id).maybeSingle(),
      supabase.from('workspace_members').select('id, user_id, display_name, role, status, created_at').eq('workspace_id', id).order('created_at'),
    ]);
    if (!w) return setMissing(true);
    setWs(w);
    setEveryone(m || []);
    const ids = (m || []).map((x) => x.id);
    const mine = (m || []).find((x) => x.user_id === userId && x.status === 'active');
    const admin = mine && mine.role !== 'member';
    const [{ data: tk }, inv] = await Promise.all([
      ids.length ? supabase.from('member_tokens').select('id, member_id, token_prefix, label, created_at, last_used_at, revoked_at')
        .in('member_id', ids).order('created_at', { ascending: false }) : { data: [] },
      admin ? supabase.from('workspace_invites').select('id, email, role, created_at')
        .eq('workspace_id', id).is('accepted_at', null).is('revoked_at', null).order('created_at') : { data: [] },
    ]);
    setTokens(tk || []);
    setInvites(inv.data || []);
  }, [id, userId]);
  useEffect(() => { reload(); }, [reload]);

  const reloadAll = useCallback(async () => { await Promise.all([reload(), reloadGroups()]); }, [reload, reloadGroups]);

  if (missing) { location.hash = '#/'; return null; }
  if (!ws) return <div className="muted">{t('loading')}</div>;

  const summary = groups?.find((g) => g.id === id);
  const tabs = [['overview', 'chart'], ['members', 'users'], ['keys', 'key'], ...(isAdmin ? [['settings', 'settings']] : [])];
  const cur = tabs.some(([k]) => k === tab) ? tab : 'overview';
  const used = members.length + invites.length;
  const { perSeat } = seatSplit(ws);

  return (
    <div className="stack">
      <a className="back-link" href="#/"><Icon name="back" size={16} />{t('back_groups')}</a>
      <div className="ws-head">
        <GroupIcon name={ws.name} color={ws.color} size={56} />
        <div className="ws-title">
          <div className="ws-name"><h1>{ws.name}</h1><StatusPill status={ws.status} weekly={summary?.weekly_pct} five={summary?.five_pct} /></div>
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
            : <a className="btn btn-primary" href={`#/w/${id}/keys`}><Icon name="plug" size={17} />{t('keys_title')}</a>}
        </div>
      </div>

      <nav className="tabs">
        {tabs.map(([k, ic]) => <a key={k} href={`#/w/${id}/${k}`} className={cur === k ? 'on' : ''}><Icon name={ic} size={16} />{t('tab_' + k)}</a>)}
      </nav>

      {cur === 'overview' && <Overview ws={ws} members={everyone} seats={members.length} isAdmin={isAdmin} />}
      {cur === 'members' && <Members ws={ws} members={members} invites={invites} tokens={tokens} me={me} role={role}
        reload={reloadAll} onInvite={() => setInviting(true)} />}
      {cur === 'keys' && <Keys ws={ws} members={everyone} me={me} isAdmin={isAdmin} tokens={tokens} reload={reload} />}
      {cur === 'settings' && isAdmin && <Settings ws={ws} seatsUsed={used} reload={reloadAll} />}

      {inviting && <InviteModal ws={ws} role={role} onClose={() => setInviting(false)} onDone={reloadAll} />}
    </div>
  );
}

// ------------------------------------------------------------------ visão geral

function Overview({ ws, members, seats, isAdmin }) {
  const [days, setDays] = useState(7);
  const [rows, setRows] = useState(null);
  const [quota, setQuota] = useState([]);

  useEffect(() => {
    let alive = true;
    setRows(null);
    (async () => {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const [{ data: u }, { data: q }] = await Promise.all([
        supabase.rpc('qv_usage_daily', { p_workspace_id: ws.id, p_days: days, p_tz: tz }),
        supabase.rpc('qv_quota_latest', { p_workspace_id: ws.id }),
      ]);
      if (!alive) return;
      setRows((u || []).map((r) => ({ ...r, total: Number(r.input_tokens) + Number(r.output_tokens) + Number(r.cache_tokens) })));
      setQuota(q || []);
    })();
    return () => { alive = false; };
  }, [ws.id, days]);

  const stats = useMemo(() => {
    if (!rows) return null;
    const names = new Map(members.map((m) => [m.id, m.display_name]));
    const byMember = new Map(), byModel = new Map();
    let total = 0, calls = 0;
    for (const r of rows) {
      total += r.total; calls += Number(r.calls);
      const bm = byMember.get(r.member_id) || { id: r.member_id, total: 0, calls: 0, models: new Map() };
      bm.total += r.total; bm.calls += Number(r.calls);
      bm.models.set(r.model, (bm.models.get(r.model) || 0) + r.total);
      byMember.set(r.member_id, bm);
      byModel.set(r.model, (byModel.get(r.model) || 0) + r.total);
    }
    const q = (mid, kind) => quota.find((x) => x.member_id === mid && x.window_kind === kind)?.remaining_pct;
    const memberRows = [...byMember.values()].map((m) => ({
      ...m,
      name: names.get(m.id) || '—',
      top: [...m.models.entries()].sort((a, b) => b[1] - a[1])[0]?.[0],
      weekly: q(m.id, 'weekly'),
      five: q(m.id, '5h'),
    }));
    for (const x of quota) if (!memberRows.some((r) => r.id === x.member_id)) {
      memberRows.push({ id: x.member_id, name: names.get(x.member_id) || '—', total: 0, calls: 0, weekly: q(x.member_id, 'weekly'), five: q(x.member_id, '5h') });
    }
    memberRows.sort((a, b) => b.total - a.total);
    const weeklies = quota.filter((x) => x.window_kind === 'weekly').map((x) => Number(x.remaining_pct));
    return {
      total, calls,
      lowest: weeklies.length ? Math.min(...weeklies) : null,
      memberRows,
      modelRows: [...byModel.entries()].sort((a, b) => b[1] - a[1]).map(([model, v]) => ({ model, total: v, share: total ? v / total : 0 })),
    };
  }, [rows, quota, members]);

  const lowCls = stats?.lowest == null ? '' : stats.lowest < 10 ? 'bad' : stats.lowest < 25 ? 'warn' : 'ok';

  return (
    <div className="stack">
      <div className="toolbar">
        {!isAdmin ? <p className="muted small"><Icon name="lock" size={14} /> {t('own_only')}</p> : <span />}
        <div className="seg">
          {[7, 30, 90].map((d) => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{t('days_' + d)}</button>)}
        </div>
      </div>
      {!stats ? <div className="muted">{t('loading')}</div> : (
        <>
          <div className="kpis">
            <Kpi icon="zap" tone="teal" label={t('k_tokens')} value={fmtNum(stats.total)} />
            <Kpi icon="activity" tone="indigo" label={t('k_calls')} value={fmtNum(stats.calls)} />
            <Kpi icon="users" tone="violet" label={t('k_seats')} value={`${seats}/${ws.max_members}`} />
            <Kpi icon="gauge" tone={lowCls || 'slate'} label={t('k_low_quota')} value={stats.lowest == null ? '—' : `${Math.round(stats.lowest)}%`} />
          </div>
          {stats.total === 0 && stats.memberRows.length === 0 ? (
            <div className="card">
              <Empty icon="plug" title={t('no_usage_title')}
                action={<a className="btn btn-primary" href={`#/w/${ws.id}/keys`}><Icon name="key" size={16} />{t('go_keys')}</a>}>
                {t('no_usage')}
              </Empty>
            </div>
          ) : (
            <>
              <div className="card">
                <div className="card-head"><h3>{t('chart_daily')}</h3><span className="muted small">{fmtNum(stats.total)} tokens</span></div>
                <DailyChart rows={rows} days={days} />
              </div>
              <div className="split-2">
                <div className="card">
                  <div className="card-head"><h3>{t('by_member')}</h3></div>
                  <div className="pool">
                    {stats.memberRows.map((m) => {
                      const share = stats.total ? (m.total / stats.total) * 100 : 0;
                      return (
                        <div className="pool-row" key={m.id}>
                          <Avatar name={m.name} size={40} />
                          <div className="pool-main">
                            <div className="pool-top">
                              <b>{m.name}</b>
                              <span className="num">{fmtNum(m.total)} <small className="muted">· {t('of_pool', { n: Math.round(share) })}</small></span>
                            </div>
                            <div className="meter brand"><i style={{ width: `${share}%` }} /></div>
                            <div className="pool-meta">
                              {m.top && <span className="muted small">{t('top_model', { m: modelLabel(m.top) })}</span>}
                              <span className="pool-pills"><QuotaPill label={t('weekly')} pct={m.weekly} /><QuotaPill label={t('five_h')} pct={m.five} /></span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="card">
                  <div className="card-head"><h3>{t('by_model')}</h3></div>
                  <div className="models">
                    {stats.modelRows.map((m) => (
                      <div className="model-row" key={m.model} title={m.model}>
                        <div className="model-top"><span>{modelLabel(m.model)}</span><b>{fmtNum(m.total)}</b></div>
                        <div className="meter brand thin"><i style={{ width: `${(m.share * 100).toFixed(1)}%` }} /></div>
                        <small className="muted">{Math.round(m.share * 100)}%</small>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}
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

function Members({ ws, members, invites, tokens, me, role, reload, onInvite }) {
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

  const lastUsed = (mid) => tokens.filter((k) => k.member_id === mid && !k.revoked_at && k.last_used_at)
    .map((k) => k.last_used_at).sort().pop();
  const hasKeys = (mid) => tokens.some((k) => k.member_id === mid && !k.revoked_at);
  const canSee = (m) => isAdmin || m.id === me?.id;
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
            const last = canSee(m) ? lastUsed(m.id) : undefined;
            const fresh = last && Date.now() - new Date(last).getTime() < 30 * 60 * 1000;
            return (
              <div className="seat" key={m.id}>
                <Avatar name={m.display_name} size={44} />
                <div className="seat-main">
                  <div className="seat-name">
                    <b>{m.display_name}</b>{m.id === me?.id && <span className="muted"> ({t('you')})</span>}
                    <span className={'tag role-' + m.role}>{t('role_' + m.role)}</span>
                  </div>
                  {canSee(m) && (
                    <span className={'conn ' + (fresh ? 'on' : last ? 'idle' : 'off')}>
                      <i />{last ? t('active_ago', { t: timeAgo(last) }) : hasKeys(m.id) ? t('st_nodata') : t('no_machine')}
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

// ------------------------------------------------------------------ chaves de coleta

function Keys({ ws, members, me, isAdmin, tokens, reload }) {
  const [label, setLabel] = useState('');
  const [fresh, setFresh] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const names = new Map(members.map((m) => [m.id, m.display_name]));

  async function generate(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    const { data, error } = await supabase.rpc('qv_create_token', { p_workspace_id: ws.id, p_label: label || null });
    setBusy(false);
    if (error) return setError(errText(error));
    setFresh(data); setLabel(''); reload();
  }

  async function revoke(k) {
    if (!confirm(t('confirm_revoke'))) return;
    const { error } = await supabase.rpc('qv_revoke_token', { p_token_id: k.id });
    if (error) setError(errText(error)); else reload();
  }

  const mine = tokens.filter((k) => k.member_id === me?.id);
  const others = tokens.filter((k) => k.member_id !== me?.id);

  const list = (rows, showMember) => rows.length === 0 ? <p className="muted">{t('no_keys')}</p> : (
    <div className="keys">
      {rows.map((k) => (
        <div key={k.id} className={'key-row' + (k.revoked_at ? ' dim' : '')}>
          <span className="kpi-ico slate"><Icon name="cpu" size={18} /></span>
          <div className="key-main">
            <b>{k.label || '—'}{showMember && <span className="muted"> · {names.get(k.member_id) || '—'}</span>}</b>
            <small className="muted"><code>{k.token_prefix}…</code> · {t('col_created')} {fmtDate(k.created_at)} · {t('col_last')} {k.last_used_at ? timeAgo(k.last_used_at) : t('never')}</small>
          </div>
          {k.revoked_at ? <span className="pill bad">{t('revoked')}</span> : <span className="pill ok">{t('active')}</span>}
          {!k.revoked_at && <button className="btn btn-sm btn-ghost danger" onClick={() => revoke(k)}>{t('revoke')}</button>}
        </div>
      ))}
    </div>
  );

  return (
    <div className="stack">
      <div className="card keys-hero">
        <div>
          <h2>{t('keys_title')}</h2>
          <p className="muted">{t('keys_intro')}</p>
        </div>
        <ol className="steps3">
          <li><span>1</span><Icon name="key" size={20} /><b>{t('step1')}</b></li>
          <li><span>2</span><Icon name="plug" size={20} /><b>{t('step2')}</b></li>
          <li><span>3</span><Icon name="activity" size={20} /><b>{t('step3')}</b></li>
        </ol>
        <form className="key-form" onSubmit={generate}>
          <input maxLength={80} placeholder={t('key_label_ph')} aria-label={t('key_label')} value={label} onChange={(e) => setLabel(e.target.value)} />
          <button className="btn btn-primary" disabled={busy}><Icon name="key" size={16} />{t('generate')}</button>
        </form>
        <ErrorBox error={error} />
      </div>

      <div className="card"><div className="card-head"><h3>{t('my_keys')}</h3></div>{list(mine, false)}</div>
      {isAdmin && others.length > 0 && <div className="card"><div className="card-head"><h3>{t('team_keys')}</h3></div>{list(others, true)}</div>}

      {fresh && (
        <Modal title={t('key_ready')} sub={t('key_once')} onClose={() => setFresh('')} icon="key" width={560}>
          <div className="form">
            <div className="keybox big"><code>{fresh}</code><CopyButton text={fresh} className="btn btn-sm btn-primary" /></div>
            <ol className="mini-steps">
              <li>{t('step2')}</li>
              <li>{t('key_how')}</li>
              <li>{t('step3')}</li>
            </ol>
            <div className="modal-actions"><button className="btn btn-primary" onClick={() => setFresh('')}>{t('continue')}</button></div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ configurações

function Settings({ ws, seatsUsed, reload }) {
  const [v, setV] = useState({
    name: ws.name, subscription: ws.subscription_name || '', price: ws.monthly_price ?? '', currency: ws.currency, color: ws.color,
    category: ws.category, seats: ws.max_members, ownerPays: ws.owner_pays !== false, listed: ws.is_listed, description: ws.description || '',
  });
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    setError(''); setOk(false); setBusy(true);
    const { error } = await supabase.rpc('qv_update_workspace', { ...groupParams(v), p_workspace_id: ws.id });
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
