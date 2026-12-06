import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { t, errText } from './i18n.js';
import { ErrorBox } from './ui.jsx';

export default function Home() {
  const [teams, setTeams] = useState(null);
  const [name, setName] = useState('');
  const [display, setDisplay] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    const { data: { user } } = await supabase.auth.getUser();
    const { data } = await supabase
      .from('workspace_members')
      .select('role, workspace:workspaces(id, name, plan, status)')
      .eq('user_id', user.id)
      .eq('status', 'active');
    setTeams((data || []).filter((r) => r.workspace).sort((a, b) => a.workspace.name.localeCompare(b.workspace.name)));
  }
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const { data, error } = await supabase.rpc('qv_create_workspace', { p_name: name, p_display_name: display || null });
    setBusy(false);
    if (error) return setError(errText(error));
    location.hash = `#/w/${data}/members`;
  }

  if (!teams) return <div className="muted">{t('loading')}</div>;

  return (
    <div className="stack">
      <h1>{t('home_title')}</h1>
      {teams.length === 0 && <p className="muted">{t('home_empty')}</p>}
      <div className="team-grid">
        {teams.map(({ role, workspace: w }) => (
          <a key={w.id} className="card team" href={`#/w/${w.id}`}>
            <strong>{w.name}</strong>
            <span className="badge">{t('role_' + role)}</span>
            {w.status !== 'active' && <span className="pill bad">{t('st_' + w.status)}</span>}
          </a>
        ))}
      </div>
      <form className="card form" onSubmit={create}>
        <h2>{t('create_team')}</h2>
        <div className="row">
          <label>{t('team_name')}<input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>{t('your_name')}<input maxLength={80} value={display} onChange={(e) => setDisplay(e.target.value)} /></label>
        </div>
        <ErrorBox error={error} />
        <div><button className="btn btn-primary" disabled={busy}>{t('create')}</button></div>
      </form>
    </div>
  );
}
