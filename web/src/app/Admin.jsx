import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { t, errText } from './i18n.js';
import { ErrorBox, fmtNum, fmtDate } from './ui.jsx';

const PLANS = ['pilot', 'solo', 'group', 'company'];

export default function Admin() {
  const [stats, setStats] = useState(null);
  const [rows, setRows] = useState(null);
  const [audit, setAudit] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [s, w, a] = await Promise.all([
      supabase.rpc('qv_admin_stats'),
      supabase.rpc('qv_admin_workspaces'),
      supabase.from('admin_audit_log').select('id, action, target_id, before, after, created_at').order('created_at', { ascending: false }).limit(50),
    ]);
    if (s.error || w.error) return setError(errText(s.error || w.error));
    setStats(s.data); setRows(w.data); setAudit(a.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorBox error={error} />;
  if (!stats || !rows) return <div className="muted">{t('loading')}</div>;

  const names = new Map(rows.map((r) => [r.id, r.name]));
  const kpis = [
    ['adm_users', stats.users], ['adm_users_7d', stats.users_7d], ['adm_ws', stats.workspaces],
    ['adm_members', stats.members], ['adm_collectors', stats.collectors_24h], ['adm_tokens', fmtNum(stats.tokens_7d)],
  ];

  return (
    <div className="stack">
      <h1>{t('adm_title')}</h1>
      <div className="kpis six">
        {kpis.map(([k, v]) => <div key={k} className="card kpi"><span>{t(k)}</span><strong>{v}</strong></div>)}
      </div>
      <div className="card scroll table-card">
        <h3>{t('adm_ws')}</h3>
        <table>
          <thead><tr>
            <th>{t('team_name')}</th><th>{t('adm_owner')}</th><th className="num">{t('tab_members_short')}</th>
            <th className="num">{t('tab_keys_short')}</th><th className="num">{t('adm_tokens')}</th><th>{t('adm_last')}</th>
            <th>{t('plan')}</th><th>{t('adm_status')}</th><th>{t('max_members')}</th><th />
          </tr></thead>
          <tbody>{rows.map((r) => <WsRow key={r.id} r={r} onSaved={load} />)}</tbody>
        </table>
      </div>
      <div className="card">
        <h3>{t('adm_audit')}</h3>
        {audit.length === 0 ? <p className="muted">—</p> : (
          <table><tbody>
            {audit.map((a) => (
              <tr key={a.id}>
                <td className="small">{fmtDate(a.created_at)}</td><td className="mono small">{a.action}</td>
                <td>{names.get(a.target_id) || a.target_id}</td>
                <td className="mono small">{diff(a.before, a.after)}</td>
              </tr>
            ))}
          </tbody></table>
        )}
      </div>
    </div>
  );
}

function diff(b, a) {
  if (!b || !a) return '';
  return Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => `${k}: ${b[k]} → ${a[k]}`).join(', ');
}

function WsRow({ r, onSaved }) {
  const [plan, setPlan] = useState(r.plan);
  const [status, setStatus] = useState(r.status);
  const [max, setMax] = useState(r.max_members);
  const [error, setError] = useState('');
  const dirty = plan !== r.plan || status !== r.status || Number(max) !== r.max_members;

  async function save() {
    setError('');
    const { error } = await supabase.rpc('qv_admin_update_workspace', {
      p_workspace_id: r.id, p_plan: plan, p_status: status, p_max_members: Number(max),
    });
    if (error) setError(errText(error)); else onSaved();
  }

  return (
    <tr>
      <td>{r.name}</td><td className="small">{r.owner_email || '—'}</td>
      <td className="num">{r.members}{r.pending_invites > 0 && <span className="muted"> +{r.pending_invites}</span>}</td>
      <td className="num">{r.active_tokens}</td><td className="num">{fmtNum(r.tokens_7d)}</td>
      <td className="small">{fmtDate(r.last_seen)}</td>
      <td><select value={plan} onChange={(e) => setPlan(e.target.value)}>{PLANS.map((p) => <option key={p}>{p}</option>)}</select></td>
      <td><select value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="active">{t('st_active')}</option><option value="suspended">{t('st_suspended')}</option>
      </select></td>
      <td><input className="tiny" type="number" min="1" max="500" value={max} onChange={(e) => setMax(e.target.value)} /></td>
      <td>{dirty && <button className="btn btn-sm btn-primary" onClick={save}>{t('save')}</button>}{error && <span className="error-inline">{error}</span>}</td>
    </tr>
  );
}
