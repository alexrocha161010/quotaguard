import { useState } from 'react';
import { supabase } from './supabase.js';
import { t, errText, useLang, setLang } from './i18n.js';
import { Logo, ErrorBox } from './ui.jsx';

export default function Login() {
  const lang = useLang();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true, emailRedirectTo: location.origin + '/app/' },
    });
    setBusy(false);
    if (error) setError(errText(error)); else setSent(true);
  }

  async function verify(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setError(errText(error));
  }

  return (
    <div className="login">
      <div className="login-card">
        <div className="login-brand"><Logo size={36} /> QuotaVisor</div>
        {!sent ? (
          <form onSubmit={send}>
            <h1>{t('login_title')}</h1>
            <p className="muted">{t('login_sub')}</p>
            <label>{t('email')}
              <input type="email" required autoFocus autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <ErrorBox error={error} />
            <button className="btn btn-primary full" disabled={busy}>{busy ? t('sending') : t('send_link')}</button>
          </form>
        ) : (
          <div className="login-step">
            <h1>{t('sent_title')}</h1>
            <p className="muted">{t('sent_body', { email })}</p>
            {!showCode ? (
              <button className="link" onClick={() => setShowCode(true)}>{t('have_code')}</button>
            ) : (
              <form onSubmit={verify}>
                <label>{t('code')}
                  <input inputMode="numeric" autoComplete="one-time-code" required value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))} />
                </label>
                <ErrorBox error={error} />
                <button className="btn btn-primary full" disabled={busy}>{t('verify')}</button>
              </form>
            )}
            <p><button className="link" onClick={() => { setSent(false); setCode(''); setError(''); }}>{t('other_email')}</button></p>
          </div>
        )}
        <div className="login-foot">
          <a href={lang === 'pt' ? '/pt/' : '/'}>{t('back_site')}</a>
          <button className="link" onClick={() => setLang(lang === 'pt' ? 'en' : 'pt')}>{lang === 'pt' ? 'English' : 'Português'}</button>
        </div>
      </div>
    </div>
  );
}
