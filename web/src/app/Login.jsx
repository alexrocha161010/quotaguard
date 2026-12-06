import { useState } from 'react';
import { supabase } from './supabase.js';
import { t, errText, useLang, setLang } from './i18n.js';
import { Logo, ErrorBox, Icon, Avatar, AvatarStack } from './ui.jsx';

const redirect = () => location.origin + '/app/';

// Modos: senha (padrão) · criar conta · link por e-mail · esqueci a senha.
export default function Login({ inviting }) {
  const lang = useLang();
  const [mode, setMode] = useState(inviting ? 'signup' : 'password');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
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
    else if (mode === 'signup') res = await supabase.auth.signUp({
      email: mail, password, options: { emailRedirectTo: redirect(), data: { full_name: name.trim() } },
    });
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
  const sub = { password: 'login_sub', signup: 'signup_sub', link: 'link_sub', reset: 'reset_sub' }[mode];
  const button = { password: 'sign_in', signup: 'create_account', link: 'send_link', reset: 'send_reset' }[mode];

  return (
    <div className="login">
      <aside className="login-aside">
        <a className="login-brand light" href={lang === 'pt' ? '/pt/' : '/'}><Logo size={34} /> QuotaVisor</a>
        <div className="aside-body">
          <h2>{t('aside_title')}</h2>
          <ul className="aside-list">
            {['aside_1', 'aside_2', 'aside_3'].map((k) => <li key={k}><span><Icon name="check" size={14} stroke={3} /></span>{t(k)}</li>)}
          </ul>
          <div className="aside-card">
            <div className="ac-head">
              <span className="ac-ico">AF</span>
              <div><b>Antigravity Family</b><small>Google AI Ultra</small></div>
              <span className="pill ok dot">{t('st_active')}</span>
            </div>
            <div className="ac-seats"><AvatarStack names={['Alex', 'Ana Lima', 'Bruno Reis']} free={3} size={30} /><small>{t('seats_line', { used: 3, max: 6, free: 3 })}</small></div>
            <div className="gc-foot">
              <span className="small muted">{t('aside_card_split')}</span>
              <span className="price">{t('aside_card_price')}</span>
            </div>
          </div>
          <p className="aside-quote"><Icon name="shield" size={16} />{t('aside_quote')}</p>
        </div>
      </aside>

      <section className="login-main">
        <div className="login-top">
          <a className="muted small back" href={lang === 'pt' ? '/pt/' : '/'}><Icon name="back" size={15} />{t('back_site')}</a>
          <span className="seg tiny">
            <button className={lang === 'pt' ? 'on' : ''} onClick={() => setLang('pt')}>PT</button>
            <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
          </span>
        </div>

        <div className="login-card">
          <div className="login-brand mobile-only"><Logo size={34} /> QuotaVisor</div>
          {inviting && !sent && <div className="alert-box info"><Icon name="users" size={17} />{t('join_banner')}</div>}
          {sent ? (
            <div className="login-step">
              <span className="sent-ico"><Icon name="mail" size={26} /></span>
              <h1>{t('sent_title')}</h1>
              <p className="muted">{sent}</p>
              <button className="btn btn-ghost" onClick={() => go('password')}><Icon name="back" size={16} />{t('back_login')}</button>
            </div>
          ) : (
            <form onSubmit={submit}>
              <div>
                <h1>{t(title)}</h1>
                <p className="muted">{t(sub)}</p>
              </div>
              {mode === 'signup' && (
                <label>{t('your_account_name')}
                  <input required maxLength={80} autoFocus autoComplete="name" placeholder={t('your_name_ph')} value={name} onChange={(e) => setName(e.target.value)} />
                </label>
              )}
              <label>{t('email')}
                <input type="email" required autoFocus={mode !== 'signup'} autoComplete="email" placeholder={t('email_ph')} value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              {needsPassword && (
                <label>
                  <span className="label-row">{t('password')}
                    {mode === 'password' && <button type="button" className="link small" onClick={() => go('reset')}>{t('forgot')}</button>}
                  </span>
                  <span className="pw">
                    <input type={show ? 'text' : 'password'} required minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password} onChange={(e) => setPassword(e.target.value)} />
                    <button type="button" className="pw-eye" onClick={() => setShow((s) => !s)} aria-label="show password">
                      <Icon name={show ? 'eyeoff' : 'eye'} size={17} />
                    </button>
                  </span>
                  {mode === 'signup' && <small className="muted">{t('password_rule')}</small>}
                </label>
              )}
              <ErrorBox error={error} />
              <button className="btn btn-primary btn-lg full" disabled={busy}>{busy ? t('sending') : t(button)}</button>
              {mode === 'password' && (
                <>
                  <div className="divider"><span>{t('or')}</span></div>
                  <button type="button" className="btn btn-ghost full" onClick={() => go('link')}><Icon name="mail" size={16} />{t('use_link')}</button>
                </>
              )}
              <p className="login-switch">
                {mode === 'password' && <>{t('no_account')} <button type="button" className="link" onClick={() => go('signup')}>{t('no_account_cta')}</button></>}
                {mode === 'signup' && <>{t('have_account')} <button type="button" className="link" onClick={() => go('password')}>{t('sign_in')}</button></>}
                {(mode === 'link' || mode === 'reset') && <button type="button" className="link" onClick={() => go('password')}>{t('back_login')}</button>}
              </p>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

// Depois do link de recuperação.
export function SetPassword({ onDone }) {
  return (
    <div className="narrow">
      <div className="card pad-lg"><PasswordForm onDone={onDone} /></div>
    </div>
  );
}

export function Account({ user, onProfileSaved }) {
  const email = user.email;
  const fullName = user.user_metadata?.full_name || user.user_metadata?.name || '';
  return (
    <div className="narrow stack">
      <a className="back-link" href="#/"><Icon name="back" size={16} />{t('my_groups')}</a>
      <h1>{t('account_title')}</h1>
      <div className="card pad-lg account-head">
        <Avatar name={fullName || email} size={52} />
        <div>
          <b>{fullName || email}</b>
          <small className="muted">{email}</small>
        </div>
      </div>
      <div className="card pad-lg"><NameForm initial={fullName} onSaved={onProfileSaved} /></div>
      <div className="card pad-lg"><PasswordForm /></div>
    </div>
  );
}

function NameForm({ initial, onSaved }) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);

  async function save(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError(t('err_name_required'));
    setBusy(true); setError(''); setOk(false);
    const { error: uErr } = await supabase.auth.updateUser({ data: { full_name: trimmed } });
    if (uErr) { setBusy(false); return setError(errText(uErr)); }
    const { error: sErr } = await supabase.rpc('qv_sync_my_name', { p_name: trimmed });
    setBusy(false);
    if (sErr) return setError(errText(sErr));
    setOk(true);
    onSaved?.();
  }

  return (
    <form className="form" onSubmit={save}>
      <h2>{t('profile_name_title')}</h2>
      <p className="muted small">{t('profile_name_hint')}</p>
      {ok && <div className="alert-box ok"><Icon name="check" size={16} />{t('name_saved')}</div>}
      <label>{t('your_account_name')}
        <input required maxLength={80} placeholder={t('your_name_ph')} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <ErrorBox error={error} />
      <div><button className="btn btn-primary" disabled={busy}>{t('save')}</button></div>
    </form>
  );
}

function PasswordForm({ onDone }) {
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
    setOk(true); setPassword(''); setAgain('');
  }

  return (
    <form className="form" onSubmit={save}>
      <h2>{t('set_password')}</h2>
      {ok && <div className="alert-box ok"><Icon name="check" size={16} />{t('password_saved')}</div>}
      {ok && onDone ? (
        <div><button type="button" className="btn btn-primary" onClick={onDone}>{t('continue')}</button></div>
      ) : (
        <>
          <div className="row">
            <label>{t('new_password')}
              <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label>{t('repeat_password')}
              <input type="password" required minLength={8} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
            </label>
          </div>
          <p className="muted small">{t('password_rule')}</p>
          <ErrorBox error={error} />
          <div><button className="btn btn-primary" disabled={busy}>{t('save')}</button></div>
        </>
      )}
    </form>
  );
}
