import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { t, useLang, setLang } from './i18n.js';
import { Logo } from './ui.jsx';
import Login from './Login.jsx';
import Home from './Home.jsx';
import Workspace from './Workspace.jsx';
import Admin from './Admin.jsx';

// Rotas por hash: #/ · #/w/<id>/<aba> · #/admin
function useRoute() {
  const read = () => (location.hash.replace(/^#\/?/, '') || '').split('/').filter(Boolean);
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => setRoute(read());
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

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;
  useEffect(() => {
    if (!userId) { setReady(false); setIsAdmin(false); return; }
    let alive = true;
    (async () => {
      await supabase.rpc('qv_accept_invites');
      const { data } = await supabase.from('platform_admins').select('user_id').maybeSingle();
      if (alive) { setIsAdmin(!!data); setReady(true); }
    })();
    return () => { alive = false; };
  }, [userId]);

  if (session === undefined) return <div className="center muted">{t('loading')}</div>;
  if (!session) return <Login />;

  const [section, id, tab] = route;
  let page;
  if (!ready) page = <div className="center muted">{t('loading')}</div>;
  else if (section === 'admin' && isAdmin) page = <Admin />;
  else if (section === 'w' && id) page = <Workspace key={id} id={id} tab={tab || 'overview'} userId={userId} />;
  else page = <Home />;

  return (
    <div className="shell" data-lang={lang}>
      <header className="top">
        <a className="brand" href="#/"><Logo /> QuotaVisor</a>
        <nav>
          <a href="#/" className={!section || section === 'w' ? 'on' : ''}>{t('teams')}</a>
          {isAdmin && <a href="#/admin" className={section === 'admin' ? 'on' : ''}>{t('admin')}</a>}
        </nav>
        <div className="top-right">
          <button className="link" onClick={() => setLang(lang === 'pt' ? 'en' : 'pt')}>{lang === 'pt' ? 'EN' : 'PT'}</button>
          <span className="muted email">{session.user.email}</span>
          <button className="btn btn-sm" onClick={() => supabase.auth.signOut()}>{t('signOut')}</button>
        </div>
      </header>
      <main className="page">{page}</main>
    </div>
  );
}
