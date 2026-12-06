import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { t, errText } from './i18n.js';
import { useGroups, seatSplit } from './groups.js';
import { ErrorBox, GroupIcon, Icon, fmtMoney } from './ui.jsx';

// #/join/<código>: prévia do grupo e botão para ocupar uma vaga.
export default function Join({ code }) {
  const { reload } = useGroups();
  const [p, setP] = useState(undefined);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    localStorage.removeItem('qv_join');
    supabase.rpc('qv_join_preview', { p_code: code }).then(({ data }) => setP(data || null));
  }, [code]);

  async function join(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const { data, error } = await supabase.rpc('qv_join_by_code', { p_code: code, p_display_name: name || null });
    setBusy(false);
    if (error) return setError(errText(error));
    await reload();
    location.hash = `#/w/${data}/keys`;
  }

  if (p === undefined) return <div className="center muted">{t('loading')}</div>;

  if (!p) {
    return (
      <div className="join">
        <div className="card join-card">
          <span className="empty-ico bad"><Icon name="link" size={26} /></span>
          <h1>{t('err_invalid_code')}</h1>
          <p className="muted">{t('join_invalid')}</p>
          <a className="btn btn-ghost" href="#/"><Icon name="back" size={16} />{t('my_groups')}</a>
        </div>
      </div>
    );
  }

  const full = !p.already_member && p.seats_used >= p.max_members;
  const free = Math.max(0, p.max_members - p.seats_used);
  const { perSeat, paying, ownerPays } = seatSplit(p);

  return (
    <div className="join">
      <form className="card join-card" onSubmit={join}>
        <span className="eyebrow">{t('join_title')}</span>
        <GroupIcon name={p.name} color={p.color} size={68} />
        <h1>{p.name}</h1>
        {p.subscription_name && <span className="tag">{p.subscription_name}</span>}
        <div className="join-facts">
          <div><b>{p.members}/{p.max_members}</b><small>{t('max_members')}</small></div>
          <div><b>{free}</b><small>{t('seat_free')}</small></div>
          {perSeat != null && <div><b>{fmtMoney(perSeat, p.currency)}</b><small>{t('per_seat', { v: '' }).replace(/^\//, '')}</small></div>}
        </div>
        {perSeat != null && !ownerPays && (
          <small className="muted">{t('mk_total_exempt', { v: fmtMoney(Number(p.monthly_price), p.currency), n: paying })}</small>
        )}
        {p.already_member ? (
          <>
            <p className="muted">{t('join_already')}</p>
            <a className="btn btn-primary btn-lg full" href={`#/w/${p.id}`}>{t('join_open')}</a>
          </>
        ) : full ? (
          <div className="alert-box warn">{t('join_full')}</div>
        ) : (
          <>
            <p className="muted">{t('join_sub')}</p>
            <label className="left">{t('your_name')}
              <input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <ErrorBox error={error} />
            <button className="btn btn-primary btn-lg full" disabled={busy}><Icon name="users" size={17} />{t('join_btn')}</button>
          </>
        )}
      </form>
    </div>
  );
}
