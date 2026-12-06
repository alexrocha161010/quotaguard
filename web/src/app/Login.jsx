import { useState } from 'react';
import { supabase } from './supabase.js';
import { t, errText, useLang, setLang } from './i18n.js';
import { Logo, ErrorBox } from './ui.jsx';

const redirect = () => location.origin + '/app/';

// Modos: senha (padrão) · criar conta · link por e-mail · esqueci a senha.
export default function Login() {
  const lang = useLang();
  const [mode, setMode] = useState('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const go = (m) => { setMode(m); setError(''); setSent(''); };

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const mail = email.trim();
    let res;
    if (mode === 'password') res = await supabase.auth.signInWithPassword({ email: mail, password });
    else if (mode === 'signup') res = await supabase.auth.signUp({ email: mail, password, options: { emailRedirectTo: redirect() } });
    else if (mode === 'link') res = await supabase.auth.signInWithOtp({ email: mail, options: { shouldCreateUser: false, emailRedirectTo: redirect() } });
    else res = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: redirect() });
    setBusy(false);
    if (res.error) return setError(errText(res.error));
    if (mode === 'signup' && !res.data.session) setSent(t('sent_confirm', { email: mail }));
    if (mode === 'link') setSent(t('sent_body', { email: mail }));
    if (mode === 'reset') setSent(t('sent_reset', { email: mail }));
  }

  const needsPassword = mode === 'password' || mode === 'signup';
  const title = { password: 'login_title', signup: 'signup_title', link: 'link_title', reset: 'reset_title' }[mode];
  const button = { password: 'sign_in', signup: 'create_account', link: 'send_link', reset: 'send_reset' }[mode];

  return (
    <div className="login">
      <div className="login-card">
        <div className="login-brand"><Logo size={36} /> QuotaVisor</div>
        {sent ? (
          <div className="login-step">
            <h1>{t('sent_title')}</h1>
            <p className="muted">{sent}</p>
            <button className="link" onClick={() => go('password')}>{t('back_login')}</button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <h1>{t(title)}</h1>
            <label>{t('email')}
              <input type="email" required autoFocus autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {needsPassword && (
              <label>{t('password')}
                <input type="password" required minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password} onChange={(e) => setPassword(e.target.value)} />
              </label>
            )}
            <ErrorBox error={error} />
            <button className="btn btn-primary full" disabled={busy}>{busy ? t('sending') : t(button)}</button>
            <div className="login-alt">
              {mode !== 'password' && <button type="button" className="link" onClick={() => go('password')}>{t('back_login')}</button>}
              {mode === 'password' && <button type="button" className="link" onClick={() => go('reset')}>{t('forgot')}</button>}
              {mode === 'password' && <button type="button" className="link" onClick={() => go('signup')}>{t('no_account')}</button>}
              {mode === 'password' && <button type="button" className="link" onClick={() => go('link')}>{t('use_link')}</button>}
            </div>
          </form>
        )}
        <div className="login-foot">
          <a href={lang === 'pt' ? '/pt/' : '/'}>{t('back_site')}</a>
          <button className="link" onClick={() => setLang(lang === 'pt' ? 'en' : 'pt')}>{lang === 'pt' ? 'English' : 'Português'}</button>
        </div>
      </div>
    </div>
  );
}

// Depois do link de recuperação, ou para quem quer definir/trocar a senha.
export function SetPassword({ onDone }) {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);

  async function save(e) {
    e.preventDefault();
    if (password !== again) return setError(t('err_mismatch'));
    setBusy(true); setError('');
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(errText(error));
    setOk(true);
  }

  return (
    <form className="card form narrow-card" onSubmit={save}>
      <h2>{t('set_password')}</h2>
      {ok ? (
        <>
          <p className="muted">{t('password_saved')}</p>
          <div><button type="button" className="btn btn-primary" onClick={onDone}>{t('continue')}</button></div>
        </>
      ) : (
        <>
          <label>{t('new_password')}
            <input type="password" required minLength={8} autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <label>{t('repeat_password')}
            <input type="password" required minLength={8} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          </label>
          <p className="muted small">{t('password_rule')}</p>
          <ErrorBox error={error} />
          <div><button className="btn btn-primary" disabled={busy}>{t('save')}</button></div>
        </>
      )}
    </form>
  );
}
