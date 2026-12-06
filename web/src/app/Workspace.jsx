import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import { t, errText } from './i18n.js';
import { ErrorBox, QuotaPill, CopyButton, DailyChart, fmtNum, fmtDate } from './ui.jsx';

export default function Workspace({ id, tab, userId }) {
  const [ws, setWs] = useState(null);
  const [members, setMembers] = useState([]);
  const [everyone, setEveryone] = useState([]); // inclui removidos: nomes no histórico de uso e chaves
  const [missing, setMissing] = useState(false);

  const reload = useCallback(async () => {
    const [{ data: w }, { data: m }] = await Promise.all([
      supabase.from('workspaces').select('id, name, plan, status, max_members').eq('id', id).maybeSingle(),
      supabase.from('workspace_members').select('id, user_id, display_name, role, status, created_at')
        .eq('workspace_id', id).order('created_at'),
    ]);
    if (!w) return setMissing(true);
    setWs(w);
    setEveryone(m || []);
    setMembers((m || []).filter((x) => x.status === 'active'));
  }, [id]);
  useEffect(() => { reload(); }, [reload]);

  if (missing) { location.hash = '#/'; return null; }
  if (!ws) return <div className="muted">{t('loading')}</div>;

  const me = members.find((m) => m.user_id === userId);
  const role = me?.role || 'member';
  const isAdmin = role === 'owner' || role === 'admin';
  const tabs = ['overview', 'members', 'keys', ...(isAdmin ? ['settings'] : [])];
  const cur = tabs.includes(tab) ? tab : 'overview';

  return (
    <div className="stack">
      <div className="ws-head">
        <h1>{ws.name}</h1>
        <span className="badge">{t('role_' + role)}</span>
        {ws.status !== 'active' && <span className="pill bad">{t('st_' + ws.status)}</span>}
      </div>
      <nav className="tabs">
        {tabs.map((k) => <a key={k} href={`#/w/${id}/${k}`} className={cur === k ? 'on' : ''}>{t('tab_' + k)}</a>)}
      </nav>
      {cur === 'overview' && <Overview ws={ws} members={everyone} isAdmin={isAdmin} />}
      {cur === 'members' && <Members ws={ws} members={members} me={me} role={role} reload={reload} />}
      {cur === 'keys' && <Keys ws={ws} members={everyone} me={me} isAdmin={isAdmin} />}
      {cur === 'settings' && isAdmin && <Settings ws={ws} reload={reload} />}
    </div>
  );
}

// ------------------------------------------------------------------ visão geral

function Overview({ ws, members, isAdmin }) {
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
    // Quem só tem cota (sem uso no período) também aparece.
    for (const x of quota) if (!byMember.has(x.member_id) && !memberRows.some((r) => r.id === x.member_id)) {
      memberRows.push({ id: x.member_id, name: names.get(x.member_id) || '—', total: 0, calls: 0, weekly: q(x.member_id, 'weekly'), five: q(x.member_id, '5h') });
    }
    memberRows.sort((a, b) => b.total - a.total);
    const weeklies = quota.filter((x) => x.window_kind === 'weekly').map((x) => Number(x.remaining_pct));
    return {
      total, calls,
      active: byMember.size,
      lowest: weeklies.length ? Math.min(...weeklies) : null,
      memberRows,
      modelRows: [...byModel.entries()].sort((a, b) => b[1] - a[1]).map(([model, v]) => ({ model, total: v, share: total ? v / total : 0 })),
    };
  }, [rows, quota, members]);

  return (
    <div className="stack">
      <div className="toolbar">
        {!isAdmin && <p className="muted small">{t('own_only')}</p>}
        <div className="seg">
          {[7, 30, 90].map((d) => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{t('days_' + d)}</button>)}
        </div>
      </div>
      {!stats ? <div className="muted">{t('loading')}</div> : (
        <>
          <div className="kpis">
            <div className="card kpi"><span>{t('k_tokens')}</span><strong>{fmtNum(stats.total)}</strong></div>
            <div className="card kpi"><span>{t('k_calls')}</span><strong>{fmtNum(stats.calls)}</strong></div>
            <div className="card kpi"><span>{t('k_active')}</span><strong>{stats.active}</strong></div>
            <div className="card kpi"><span>{t('k_low_quota')}</span><strong>{stats.lowest == null ? '—' : `${Math.round(stats.lowest)}%`}</strong></div>
          </div>
          {stats.total === 0 && stats.memberRows.length === 0 ? (
            <div className="card empty">{t('no_usage')} <a href={`#/w/${ws.id}/keys`}>{t('tab_keys')} →</a></div>
          ) : (
            <>
              <div className="card"><h3>{t('chart_daily')}</h3><DailyChart rows={rows} days={days} /></div>
              <div className="card">
                <h3>{t('by_member')}</h3>
                <table>
                  <thead><tr><th>{t('col_member')}</th><th className="num">{t('col_tokens')}</th><th className="num">{t('col_calls')}</th><th>{t('col_top_model')}</th><th>{t('col_weekly')}</th><th>{t('col_5h')}</th></tr></thead>
                  <tbody>
                    {stats.memberRows.map((m) => (
                      <tr key={m.id}>
                        <td>{m.name}</td><td className="num">{fmtNum(m.total)}</td><td className="num">{fmtNum(m.calls)}</td>
                        <td className="mono">{m.top || '—'}</td><td><QuotaPill pct={m.weekly} /></td><td><QuotaPill pct={m.five} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="card">
                <h3>{t('by_model')}</h3>
                <table>
                  <thead><tr><th>{t('col_model')}</th><th className="num">{t('col_tokens')}</th><th>{t('col_share')}</th></tr></thead>
                  <tbody>
                    {stats.modelRows.map((m) => (
                      <tr key={m.model}>
                        <td className="mono">{m.model}</td><td className="num">{fmtNum(m.total)}</td>
                        <td><div className="share"><div className="bar"><i style={{ width: `${(m.share * 100).toFixed(1)}%` }} /></div><span>{Math.round(m.share * 100)}%</span></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ membros

function Members({ ws, members, me, role, reload }) {
  const isAdmin = role === 'owner' || role === 'admin';
  const [invites, setInvites] = useState([]);
  const [email, setEmail] = useState('');
  const [invRole, setInvRole] = useState('member');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadInvites = useCallback(async () => {
    if (!isAdmin) return;
    const { data } = await supabase.from('workspace_invites').select('id, email, role, created_at')
      .eq('workspace_id', ws.id).is('accepted_at', null).is('revoked_at', null).order('created_at');
    setInvites(data || []);
  }, [ws.id, isAdmin]);
  useEffect(() => { loadInvites(); }, [loadInvites]);

  const run = async (fn, args, after) => {
    setError(''); setBusy(true);
    const { error } = await supabase.rpc(fn, args);
    setBusy(false);
    if (error) { setError(errText(error)); return false; }
    await (after || reload)();
    return true;
  };

  async function invite(e) {
    e.preventDefault();
    if (await run('qv_invite_member', { p_workspace_id: ws.id, p_email: email, p_role: invRole }, loadInvites)) setEmail('');
  }

  const canRemove = (m) => m.role !== 'owner' && m.id !== me?.id && (role === 'owner' || (role === 'admin' && m.role === 'member'));

  return (
    <div className="stack">
      <ErrorBox error={error} />
      <div className="card">
        <div className="card-head">
          <h3>{t('tab_members')}</h3>
          <span className="muted small">{t('seats', { used: members.length + invites.length, max: ws.max_members })}</span>
        </div>
        <table>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td>{m.display_name}{m.id === me?.id && <span className="muted"> ({t('you')})</span>}</td>
                <td><span className="badge">{t('role_' + m.role)}</span></td>
                <td className="actions">
                  {(m.id === me?.id || isAdmin) && (
                    <button className="link" disabled={busy} onClick={() => {
                      const n = prompt(t('rename'), m.display_name);
                      if (n && n.trim()) run('qv_rename_member', { p_member_id: m.id, p_name: n });
                    }}>{t('rename')}</button>
                  )}
                  {role === 'owner' && m.role !== 'owner' && (
                    <button className="link" disabled={busy} onClick={() => run('qv_set_member_role', { p_member_id: m.id, p_role: m.role === 'admin' ? 'member' : 'admin' })}>
                      {m.role === 'admin' ? t('make_member') : t('make_admin')}
                    </button>
                  )}
                  {canRemove(m) && (
                    <button className="link danger" disabled={busy} onClick={() => confirm(t('confirm_remove', { name: m.display_name })) && run('qv_remove_member', { p_member_id: m.id })}>{t('remove')}</button>
                  )}
                  {m.id === me?.id && m.role !== 'owner' && (
                    <button className="link danger" disabled={busy} onClick={() => confirm(t('confirm_leave')) && run('qv_remove_member', { p_member_id: m.id }, async () => { location.hash = '#/'; })}>{t('leave')}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isAdmin && (
        <>
          <form className="card form" onSubmit={invite}>
            <h3>{t('invite_title')}</h3>
            <div className="row">
              <label>{t('email')}<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              {role === 'owner' && (
                <label className="narrow">{t('role')}
                  <select value={invRole} onChange={(e) => setInvRole(e.target.value)}>
                    <option value="member">{t('role_member')}</option>
                    <option value="admin">{t('role_admin')}</option>
                  </select>
                </label>
              )}
            </div>
            <p className="muted small">{t('invite_hint')} <span className="mono">{location.origin}/app/</span></p>
            <div><button className="btn btn-primary" disabled={busy}>{t('invite_btn')}</button></div>
          </form>
          {invites.length > 0 && (
            <div className="card">
              <h3>{t('pending_invites')}</h3>
              <table><tbody>
                {invites.map((i) => (
                  <tr key={i.id}>
                    <td>{i.email}</td><td><span className="badge">{t('role_' + i.role)}</span></td><td className="muted small">{fmtDate(i.created_at)}</td>
                    <td className="actions"><button className="link danger" disabled={busy} onClick={() => run('qv_revoke_invite', { p_invite_id: i.id }, loadInvites)}>{t('revoke')}</button></td>
                  </tr>
                ))}
              </tbody></table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ chaves de coleta

function Keys({ ws, members, me, isAdmin }) {
  const [keys, setKeys] = useState(null);
  const [label, setLabel] = useState('');
  const [fresh, setFresh] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const names = new Map(members.map((m) => [m.id, m.display_name]));

  const load = useCallback(async () => {
    const ids = members.map((m) => m.id);
    if (!ids.length) return setKeys([]);
    const { data } = await supabase.from('member_tokens')
      .select('id, member_id, token_prefix, label, created_at, last_used_at, revoked_at')
      .in('member_id', ids).order('created_at', { ascending: false });
    setKeys(data || []);
  }, [members]);
  useEffect(() => { load(); }, [load]);

  async function generate(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    const { data, error } = await supabase.rpc('qv_create_token', { p_workspace_id: ws.id, p_label: label || null });
    setBusy(false);
    if (error) return setError(errText(error));
    setFresh(data); setLabel(''); load();
  }

  async function revoke(k) {
    if (!confirm(t('confirm_revoke'))) return;
    const { error } = await supabase.rpc('qv_revoke_token', { p_token_id: k.id });
    if (error) setError(errText(error)); else load();
  }

  const mine = (keys || []).filter((k) => k.member_id === me?.id);
  const others = (keys || []).filter((k) => k.member_id !== me?.id);

  const table = (list, showMember) => list.length === 0 ? <p className="muted">{t('no_keys')}</p> : (
    <table>
      <thead><tr>{showMember && <th>{t('col_member')}</th>}<th>{t('col_label')}</th><th>{t('col_prefix')}</th><th>{t('col_created')}</th><th>{t('col_last')}</th><th>{t('col_status')}</th><th /></tr></thead>
      <tbody>
        {list.map((k) => (
          <tr key={k.id} className={k.revoked_at ? 'dim' : ''}>
            {showMember && <td>{names.get(k.member_id) || '—'}</td>}
            <td>{k.label || '—'}</td><td className="mono">{k.token_prefix}…</td>
            <td className="small">{fmtDate(k.created_at)}</td><td className="small">{fmtDate(k.last_used_at)}</td>
            <td>{k.revoked_at ? <span className="pill bad">{t('revoked')}</span> : <span className="pill ok">{t('active')}</span>}</td>
            <td className="actions">{!k.revoked_at && <button className="link danger" onClick={() => revoke(k)}>{t('revoke')}</button>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className="stack">
      <p className="muted">{t('keys_intro')}</p>
      <ErrorBox error={error} />
      {fresh && (
        <div className="card fresh">
          <strong>{t('key_once')}</strong>
          <div className="keybox"><code>{fresh}</code><CopyButton text={fresh} /></div>
          <p className="muted small">{t('key_how')}</p>
          <button className="link" onClick={() => setFresh('')}>{t('close')}</button>
        </div>
      )}
      <form className="card form" onSubmit={generate}>
        <h3>{t('new_key')}</h3>
        <div className="row">
          <label>{t('key_label')}<input maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} /></label>
        </div>
        <div><button className="btn btn-primary" disabled={busy}>{t('generate')}</button></div>
      </form>
      <div className="card"><h3>{t('my_keys')}</h3>{keys ? table(mine, false) : t('loading')}</div>
      {isAdmin && others.length > 0 && <div className="card"><h3>{t('team_keys')}</h3>{table(others, true)}</div>}
    </div>
  );
}

// ------------------------------------------------------------------ configurações

function Settings({ ws, reload }) {
  const [name, setName] = useState(ws.name);
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);

  async function save(e) {
    e.preventDefault();
    setError(''); setOk(false);
    const { error } = await supabase.rpc('qv_rename_workspace', { p_workspace_id: ws.id, p_name: name });
    if (error) return setError(errText(error));
    setOk(true); reload();
  }

  return (
    <div className="stack">
      <form className="card form" onSubmit={save}>
        <label>{t('settings_name')}<input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <ErrorBox error={error} />
        <div><button className="btn btn-primary">{t('save')}</button> {ok && <span className="muted small">{t('adm_saved')}</span>}</div>
      </form>
      <div className="card">
        <dl className="facts">
          <dt>{t('plan')}</dt><dd>{ws.plan}</dd>
          <dt>{t('max_members')}</dt><dd>{ws.max_members}</dd>
        </dl>
      </div>
    </div>
  );
}
