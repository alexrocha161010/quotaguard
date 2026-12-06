import { useCallback, useEffect, useMemo, useState } from 'react';
import { GroupsCtx, useGroups } from './groups.js';
import { supabase } from './supabase.js';
import { t, useLang, setLang } from './i18n.js';
import { Logo, Icon, Avatar, Dropdown, GroupIcon } from './ui.jsx';
import Login, { Account, SetPassword } from './Login.jsx';
import Home, { CreateGroupModal } from './Home.jsx';
import Workspace from './Workspace.jsx';
import Join from './Join.jsx';
import Admin from './Admin.jsx';
import Explore, { GroupPage } from './Market.jsx';

// Rotas por hash: #/ · #/explorar[/<categoria>] · #/g/<id> · #/w/<id>/<aba> · #/join/<código> · #/account · #/admin
function useRoute() {
  const read = () => (location.hash.replace(/^#\/?/, '') || '').split('/').filter(Boolean);
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export default function App() {
  const lang = useLang();
  const route = useRoute();
  const [session, setSession] = useState(undefined);
  const [isAdmin, setIsAdmin] = useState(false);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [groups, setGroups] = useState(null);
  const [plan, setPlan] = useState(null);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [requests, setRequests] = useState([]);

  // Link de convite aberto sem login: guarda o código para depois do login.
  if (session === null && route[0] === 'join' && route[1]) localStorage.setItem('qv_join', route[1]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      setSession(s);
      if (e === 'PASSWORD_RECOVERY') setRecovery(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadGroups = useCallback(async () => {
    const [{ data }, { data: rq }, { data: pl }] = await Promise.all([
      supabase.rpc('qv_my_workspaces'),
      supabase.rpc('qv_my_join_requests'),
      supabase.rpc('qv_my_plan'),
    ]);
    setGroups(data || []);
    setRequests(rq || []);
    setPlan(pl || null);
  }, []);

  const userId = session?.user?.id;
  useEffect(() => {
    if (!userId) { setReady(false); setIsAdmin(false); setGroups(null); setPlan(null); return; }
    let alive = true;
    (async () => {
      await supabase.rpc('qv_accept_invites');
      const [{ data }] = await Promise.all([supabase.from('platform_admins').select('user_id').maybeSingle(), loadGroups()]);
      if (!alive) return;
      setIsAdmin(!!data); setReady(true);
      const code = localStorage.getItem('qv_join');
      if (code && !location.hash.startsWith('#/join/')) location.hash = `#/join/${code}`;
    })();
    return () => { alive = false; };
  }, [userId, loadGroups]);

  const ctx = useMemo(() => ({ groups, requests, plan, reload: loadGroups, openCreate: () => setCreating(true) }), [groups, requests, plan, loadGroups]);

  if (session === undefined) return <div className="center muted">{t('loading')}</div>;
  if (!session) return <Login inviting={!!localStorage.getItem('qv_join')} />;

  const [section, id, tab] = route;
  let page;
  if (recovery) page = <SetPassword onDone={() => { setRecovery(false); location.hash = '#/'; }} />;
  else if (!ready) page = <div className="center muted">{t('loading')}</div>;
  else if (section === 'account') page = <Account user={session.user} onProfileSaved={loadGroups} />;
  else if (section === 'admin' && isAdmin) page = <Admin />;
  else if (section === 'join' && id) page = <Join key={id} code={id} />;
  else if (section === 'explorar') page = <Explore key={id || 'all'} cat={id} />;
  else if (section === 'g' && id) page = <GroupPage key={id} id={id} />;
  else if (section === 'w' && id) page = <Workspace key={id} id={id} tab={tab || 'overview'} userId={userId} />;
  else page = <Home query={query} />;

  return (
    <GroupsCtx.Provider value={ctx}>
      <div className="shell" data-lang={lang}>
        <Topbar user={session.user} isAdmin={isAdmin} section={section} query={query} setQuery={setQuery} lang={lang} />
        <main className="page">{page}</main>
        {creating && <CreateGroupModal onClose={() => setCreating(false)} />}
      </div>
    </GroupsCtx.Provider>
  );
}

function Topbar({ user, isAdmin, section, query, setQuery, lang }) {
  const email = user.email;
  const displayName = user.user_metadata?.full_name || user.user_metadata?.name || email;
  const { groups, requests, openCreate } = useGroups();
  const [focus, setFocus] = useState(false);
  const list = groups || [];
  const q = query.trim().toLowerCase();
  const matches = q ? list.filter((g) => (g.name + ' ' + (g.subscription_name || '')).toLowerCase().includes(q)).slice(0, 6) : [];
  const onHome = !section;

  const alerts = [];
  for (const g of list) {
    if (g.scope === 'team' && g.pending_invites > 0) alerts.push({ g, kind: 'info', href: `#/w/${g.id}/members`, text: t('notif_invites', { n: g.pending_invites }) });
    if (g.pending_requests > 0) alerts.unshift({ g, kind: 'info', href: `#/w/${g.id}/members`, text: t(g.pending_requests === 1 ? 'notif_requests_1' : 'notif_requests', { n: g.pending_requests }) });
  }
  for (const r of requests || []) {
    if (r.status === 'approved') alerts.push({ g: { id: r.workspace_id, name: r.workspace_name }, kind: 'ok', href: `#/w/${r.workspace_id}`, text: t('notif_approved') });
    if (r.status === 'declined') alerts.push({ g: { id: r.workspace_id, name: r.workspace_name }, kind: 'bad', href: `#/g/${r.workspace_id}`, text: t('notif_declined') });
  }

  const go = (g) => { setQuery(''); location.hash = `#/w/${g.id}`; };

  return (
    <header className="top">
      <div className="top-in">
        <a className="brand" href="#/"><Logo /> <span>QuotaVisor</span></a>

        <div className={'search' + (focus && q && !onHome ? ' open' : '')}>
          <Icon name="search" size={17} />
          <input value={query} placeholder={t('search_ph')} aria-label={t('search_ph')}
            onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches[0]) go(matches[0]);
              if (e.key === 'Escape') setQuery('');
            }} />
          {focus && q && !onHome && (
            <div className="search-res">
              {matches.length === 0 ? <div className="muted small pad">{t('search_none')}</div> : matches.map((g) => (
                <button key={g.id} onMouseDown={() => go(g)}>
                  <GroupIcon name={g.name} color={g.color} size={30} />
                  <span><b>{g.name}</b><small>{g.subscription_name || t('role_' + g.my_role)}</small></span>
                </button>
              ))}
            </div>
          )}
        </div>

        <nav className="top-nav">
          <a href="#/explorar" className={section === 'explorar' || section === 'g' ? 'on' : ''}><Icon name="compass" size={17} />{t('nav_explore')}</a>
          <a href="#/" className={!section || section === 'w' ? 'on' : ''}><Icon name="users" size={17} />{t('my_groups')}</a>
        </nav>

        <div className="top-right">
          <button className="btn btn-primary btn-create" onClick={openCreate}><Icon name="plus" size={17} /><span>{t('create_group')}</span></button>

          <Dropdown trigger={({ toggle }) => (
            <button className="icon-btn bell" onClick={toggle} aria-label={t('notifications')}>
              <Icon name="bell" size={19} />{alerts.length > 0 && <span className="badge-dot">{alerts.length}</span>}
            </button>
          )}>
            <div className="dd-title">{t('notifications')}</div>
            {alerts.length === 0 ? <div className="dd-empty">{t('no_notifications')}</div> : alerts.map((a, i) => (
              <a key={i} className="dd-item notif" href={a.href || `#/w/${a.g.id}/${a.kind === 'info' ? 'members' : 'overview'}`} data-close>
                <span className={'nd ' + a.kind} />
                <span><b>{a.g.name}</b><small>{a.text}</small></span>
              </a>
            ))}
          </Dropdown>

          <Dropdown trigger={({ toggle }) => (
            <button className="avatar-btn" onClick={toggle} aria-label={t('account')}>
              <Avatar name={displayName} size={34} /><Icon name="chevron" size={15} />
            </button>
          )}>
            <div className="dd-user"><Avatar name={displayName} size={38} /><span><b>{displayName}</b><small>{email}</small></span></div>
            <a className="dd-item" href="#/" data-close><Icon name="users" />{t('my_groups')}</a>
            <a className="dd-item" href="#/account" data-close><Icon name="lock" />{t('account')}</a>
            {isAdmin && <a className="dd-item" href="#/admin" data-close><Icon name="shield" />{t('admin')}</a>}
            <div className="dd-item lang-row">
              <Icon name="globe" />{t('language')}
              <span className="seg tiny">
                <button className={lang === 'pt' ? 'on' : ''} onClick={() => setLang('pt')}>PT</button>
                <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
              </span>
            </div>
            <div className="dd-sep" />
            <button className="dd-item danger" onClick={() => supabase.auth.signOut()} data-close><Icon name="logout" />{t('signOut')}</button>
          </Dropdown>
        </div>
      </div>
    </header>
  );
}
