import { useState } from 'react';
import { supabase } from './supabase.js';
import { t, errText, locale } from './i18n.js';
import { useGroups } from './groups.js';
import {
  ErrorBox, Icon, Modal, AvatarStack, GroupIcon, QuotaBar, StatusPill, fmtNum, fmtMoney, GROUP_COLORS, timeAgo,
} from './ui.jsx';

export const PLAN_SUGGESTIONS = [
  'Google AI Ultra', 'Google AI Pro', 'Claude Max', 'Claude Pro', 'ChatGPT Pro', 'ChatGPT Plus', 'Cursor Pro', 'Cursor Ultra', 'GitHub Copilot',
];

export default function Home({ query }) {
  const { groups, openCreate } = useGroups();
  if (!groups) return <div className="muted">{t('loading')}</div>;

  const q = query.trim().toLowerCase();
  const list = q ? groups.filter((g) => (g.name + ' ' + (g.subscription_name || '')).toLowerCase().includes(q)) : groups;

  if (groups.length === 0) {
    return (
      <div className="hero-empty">
        <div className="he-art" aria-hidden="true">
          <AvatarStack names={['Ana', 'Bruno Reis']} free={3} size={46} />
        </div>
        <h1>{t('empty_title')}</h1>
        <p className="muted">{t('empty_body')}</p>
        <button className="btn btn-primary btn-lg" onClick={openCreate}><Icon name="plus" />{t('empty_cta')}</button>
        <p className="muted small"><Icon name="link" size={14} /> {t('empty_join')}</p>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{t('home_title')}</h1>
          <p className="muted">{t('home_sub')}</p>
        </div>
      </div>
      {list.length === 0 && <p className="muted">{t('no_match', { q: query })}</p>}
      <div className="group-grid">
        {list.map((g) => <GroupCard key={g.id} g={g} />)}
        {!q && (
          <button className="group-card add" onClick={openCreate}>
            <span className="add-ico"><Icon name="plus" size={22} /></span>
            <b>{t('create_group')}</b>
            <small className="muted">{t('new_group_sub')}</small>
          </button>
        )}
      </div>
    </div>
  );
}

function GroupCard({ g }) {
  const names = (g.members || []).map((m) => m.name);
  const used = g.members_count + (g.pending_invites || 0);
  const free = Math.max(0, g.max_members - used);
  const perSeat = g.monthly_price ? Number(g.monthly_price) / g.max_members : null;
  const machines = g.machines_7d === 1 ? t('machine_1') : g.machines_7d ? t('machines_n', { n: g.machines_7d }) : t('no_machines');

  return (
    <a className="group-card" href={`#/w/${g.id}`}>
      <div className="gc-head">
        <GroupIcon name={g.name} color={g.color} />
        <div className="gc-title">
          <b>{g.name}</b>
          <span className="gc-badges">
            <span className="tag" style={{ color: (GROUP_COLORS[g.color] || GROUP_COLORS.teal)[0] }}>{g.subscription_name || t('plan_' + g.plan)}</span>
            <span className="tag soft">{t('role_' + g.my_role)}</span>
          </span>
        </div>
        <Icon name="right" className="gc-go" />
      </div>

      <div className="gc-seats">
        <AvatarStack names={names} free={free} size={32} />
        <small>{free > 0 ? t(free === 1 ? 'seats_line_1' : 'seats_line', { used, max: g.max_members, free }) : t('seats_full', { used, max: g.max_members })}</small>
      </div>

      <div className="gc-quota">
        <QuotaBar label={t('weekly')} pct={g.weekly_pct} />
        <QuotaBar label={t('five_h')} pct={g.five_pct} />
      </div>

      <div className="gc-foot">
        <StatusPill status={g.status} weekly={g.weekly_pct} five={g.five_pct} />
        {perSeat != null && <span className="price">{t('per_seat', { v: fmtMoney(perSeat, g.currency) })}</span>}
      </div>
      <div className="gc-meta">
        <span><Icon name="zap" size={14} />{t('tokens_week', { n: fmtNum(Number(g.tokens_7d)) })}{g.scope === 'self' ? ` (${t('your_usage')})` : ''}</span>
        <span><Icon name="cpu" size={14} />{machines}{g.last_seen ? ` · ${timeAgo(g.last_seen)}` : ''}</span>
      </div>
    </a>
  );
}

// Campos compartilhados entre "criar grupo" e configurações.
export function GroupFields({ v, set, withDisplay }) {
  const field = (k) => (e) => set({ ...v, [k]: e.target.value });
  return (
    <>
      <label>{t('group_name')}
        <input required maxLength={80} autoFocus placeholder={t('group_name_ph')} value={v.name} onChange={field('name')} />
      </label>
      <label>{t('subscription')}
        <input maxLength={60} list="qv-plans" placeholder={t('subscription_ph')} value={v.subscription} onChange={field('subscription')} />
        <datalist id="qv-plans">{PLAN_SUGGESTIONS.map((p) => <option key={p} value={p} />)}</datalist>
      </label>
      <div className="row">
        <label>{t('monthly_price')}
          <input type="number" min="0" step="0.01" inputMode="decimal" placeholder="0,00" value={v.price} onChange={field('price')} />
        </label>
        <label className="narrow-field">{t('currency')}
          <select value={v.currency} onChange={field('currency')}>
            <option>BRL</option><option>USD</option><option>EUR</option>
          </select>
        </label>
      </div>
      <small className="muted hint">{t('monthly_hint')}</small>
      <div className="field">
        <span className="field-label">{t('color')}</span>
        <div className="swatches">
          {Object.entries(GROUP_COLORS).map(([k, [fg]]) => (
            <button type="button" key={k} className={'swatch' + (v.color === k ? ' on' : '')} style={{ background: fg }}
              onClick={() => set({ ...v, color: k })} aria-label={k} />
          ))}
        </div>
      </div>
      {withDisplay && (
        <label>{t('your_name')}
          <input maxLength={80} value={v.display} onChange={field('display')} />
        </label>
      )}
    </>
  );
}

export function CreateGroupModal({ onClose }) {
  const { reload } = useGroups();
  const [v, setV] = useState({
    name: '', subscription: '', price: '', currency: locale() === 'pt-BR' ? 'BRL' : 'USD', color: 'teal', display: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function create(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const { data, error } = await supabase.rpc('qv_create_workspace', {
      p_name: v.name, p_display_name: v.display || null, p_subscription_name: v.subscription || null,
      p_monthly_price: v.price === '' ? null : Number(v.price), p_currency: v.currency, p_color: v.color,
    });
    setBusy(false);
    if (error) return setError(errText(error));
    await reload();
    onClose();
    location.hash = `#/w/${data}/members`;
  }

  return (
    <Modal title={t('new_group_title')} sub={t('new_group_sub')} onClose={onClose} icon="users">
      <form className="form" onSubmit={create}>
        <GroupFields v={v} set={setV} withDisplay />
        <ErrorBox error={error} />
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>{t('cancel')}</button>
          <button className="btn btn-primary" disabled={busy}><Icon name="plus" size={16} />{t('create')}</button>
        </div>
      </form>
    </Modal>
  );
}
