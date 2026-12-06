import { useState } from 'react';
import { supabase } from './supabase.js';
import { t, errText, locale } from './i18n.js';
import { useGroups, seatSplit } from './groups.js';
import {
  ErrorBox, Icon, Modal, AvatarStack, GroupIcon, GroupStatusPill, fmtMoney, GROUP_COLORS,
  Combobox, Select, Stepper, Toggle,
} from './ui.jsx';
import { CATEGORIES, SERVICES } from './catalog.js';


export default function Home({ query }) {
  const { groups, plan, openCreate } = useGroups();
  if (!groups) return <div className="muted">{t('loading')}</div>;

  const q = query.trim().toLowerCase();
  const list = q ? groups.filter((g) => (g.name + ' ' + (g.subscription_name || '')).toLowerCase().includes(q)) : groups;
  const planBadge = plan && (
    <span className="tag soft">
      {t('tier_' + plan.tier)} · {plan.tier === 'pro' ? t('tier_unlimited', { n: plan.owned_groups }) : t('tier_count', { used: plan.owned_groups, max: plan.limit })}
    </span>
  );

  if (groups.length === 0) {
    return (
      <div className="hero-empty">
        <div className="he-art" aria-hidden="true">
          <AvatarStack names={['Ana', 'Bruno Reis']} free={3} size={46} />
        </div>
        <h1>{t('empty_title')}</h1>
        <p className="muted">{t('empty_body')}</p>
        <div className="he-cta">
          <button className="btn btn-primary btn-lg" onClick={openCreate}><Icon name="plus" />{t('empty_cta')}</button>
          <a className="btn btn-lg" href="#/explorar"><Icon name="compass" />{t('explore_cta')}</a>
        </div>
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
        {planBadge}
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
  const { perSeat, price, paying, ownerPays } = seatSplit(g);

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

      <div className="gc-foot">
        <GroupStatusPill status={g.status} free={free} />
        {perSeat != null && <span className="price">{t('per_seat', { v: fmtMoney(perSeat, g.currency) })}</span>}
      </div>
      <div className="gc-meta">
        <span>
          <Icon name="wallet" size={14} />
          {price != null
            ? t(ownerPays ? 'card_split_all' : 'card_split_exempt', { total: fmtMoney(price, g.currency), n: paying })
            : t('mk_price_free')}
        </span>
        <span>
          <Icon name={g.is_listed ? 'compass' : 'lock'} size={14} />
          {g.pending_requests > 0
            ? t(g.pending_requests === 1 ? 'notif_requests_1' : 'notif_requests', { n: g.pending_requests })
            : g.is_listed ? t('card_listed') : t('card_private')}
        </span>
      </div>
    </a>
  );
}

// Campos compartilhados entre "criar grupo" e configurações.
export function GroupFields({ v, set, withDisplay, seatsMin = 2 }) {
  const field = (k) => (e) => set({ ...v, [k]: e.target.value });
  const groups = CATEGORIES.map((c) => ({ id: c.id, label: t('cat_' + c.id), icon: c.icon, items: SERVICES.filter((s) => s.category === c.id) }));
  const seats = Number(v.seats) || 0;
  const additional = v.seats === '' ? '' : Math.max(1, seats - 1);
  const ownerPays = v.ownerPays !== false;
  const { perSeat, paying } = seatSplit({ max_members: seats, monthly_price: v.price, owner_pays: ownerPays });
  return (
    <>
      <label>{t('group_name')}
        <input required maxLength={80} autoFocus placeholder={t('group_name_ph')} value={v.name} onChange={field('name')} />
      </label>
      <div className="row">
        <div className="field grow">
          <span className="field-label">{t('subscription')}</span>
          <Combobox value={v.subscription} ariaLabel={t('subscription')} placeholder={t('subscription_ph')} groups={groups}
            freeLabel={(x) => t('use_custom', { x })}
            onChange={(x) => set((cur) => ({ ...cur, subscription: x }))}
            onPick={(svc) => set((cur) => ({ ...cur, subscription: svc.name, category: svc.category }))} />
        </div>
        <div className="field narrow-field wide">
          <span className="field-label">{t('category')}</span>
          <Select value={v.category} onChange={(x) => set({ ...v, category: x })} ariaLabel={t('category')}
            options={CATEGORIES.map((c) => ({ value: c.id, label: t('cat_' + c.id), icon: c.icon }))} />
        </div>
      </div>
      <div className="row row-seats">
        <label className="grow">{t('monthly_price')}
          <input type="number" min="0" step="0.01" inputMode="decimal" placeholder="0,00" value={v.price} onChange={field('price')} />
        </label>
        <div className="field narrow-field">
          <span className="field-label">{t('currency')}</span>
          <Select value={v.currency} onChange={(x) => set({ ...v, currency: x })} ariaLabel={t('currency')}
            options={[['BRL', 'Real'], ['USD', 'Dólar'], ['EUR', 'Euro']].map(([c, n]) => ({ value: c, label: c, hint: n }))} />
        </div>
        <div className="field narrow-field seats-field">
          <span className="field-label">{t('additional_seats')}</span>
          <Stepper value={additional} min={Math.max(1, seatsMin - 1)} max={19} ariaLabel={t('additional_seats')}
            onChange={(x) => set({ ...v, seats: x === '' ? '' : x + 1 })} />
        </div>
      </div>
      <small className="muted hint">
        {perSeat != null
          ? t(ownerPays ? 'per_seat_preview_all' : 'per_seat_preview_exempt', {
              v: fmtMoney(perSeat, v.currency), total: seats, add: Math.max(1, seats - 1), paying,
            })
          : seats >= 2
            ? t('seats_total_hint', { total: seats, add: seats - 1 })
            : t('monthly_hint')}
      </small>
      <div className="listing-box">
        <Toggle checked={!ownerPays} onChange={(x) => set({ ...v, ownerPays: !x })}
          label={t('owner_exempt_toggle')}
          hint={t('owner_exempt_hint', { n: Math.max(1, (seats || 6) - 1) })} />
      </div>
      <div className="row">
        <div className="field narrow-field">
          <label>{t('billing_day')}
            <input type="number" min="1" max="31" inputMode="numeric" placeholder="10" value={v.billingDay} onChange={field('billingDay')} />
          </label>
        </div>
        <label className="grow">{t('payment_info')}
          <input maxLength={240} placeholder={t('payment_info_ph')} value={v.paymentInfo} onChange={field('paymentInfo')} />
        </label>
      </div>
      <small className="muted hint">{t('payment_info_hint')}</small>
      <div className="field">
        <span className="field-label">{t('color')}</span>
        <div className="swatches">
          {Object.entries(GROUP_COLORS).map(([k, [fg]]) => (
            <button type="button" key={k} className={'swatch' + (v.color === k ? ' on' : '')} style={{ background: fg }}
              onClick={() => set({ ...v, color: k })} aria-label={k} />
          ))}
        </div>
      </div>
      <div className="listing-box">
        <Toggle checked={v.listed} onChange={(x) => set({ ...v, listed: x })} label={t('list_toggle')} hint={t('list_toggle_hint')} />
        {v.listed && (
          <label>{t('description')}
            <textarea rows={3} maxLength={400} placeholder={t('description_ph')} value={v.description} onChange={field('description')} />
          </label>
        )}
      </div>
      {withDisplay && (
        <label>{t('your_name')}
          <input maxLength={80} value={v.display} onChange={field('display')} />
        </label>
      )}
    </>
  );
}

// Valores do formulário → parâmetros das RPCs.
export const groupParams = (v) => ({
  p_name: v.name, p_subscription_name: v.subscription || null,
  p_monthly_price: v.price === '' ? null : Number(v.price), p_currency: v.currency, p_color: v.color,
  p_category: v.category, p_is_listed: !!v.listed, p_description: v.description || '', p_max_members: Number(v.seats) || null,
  p_owner_pays: v.ownerPays !== false,
  p_billing_day: v.billingDay === '' || v.billingDay == null ? null : Number(v.billingDay),
  p_payment_info: v.paymentInfo || '',
});

export function CreateGroupModal({ onClose }) {
  const { reload, plan } = useGroups();
  const [v, setV] = useState({
    name: '', subscription: '', price: '', currency: locale() === 'pt-BR' ? 'BRL' : 'USD', color: 'teal', display: '',
    category: 'assistants', seats: 6, ownerPays: true, billingDay: '', paymentInfo: '', listed: false, description: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const atLimit = plan && plan.owned_groups >= plan.limit;

  async function create(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const { data, error } = await supabase.rpc('qv_create_workspace', { ...groupParams(v), p_display_name: v.display || null });
    setBusy(false);
    if (error) return setError(errText(error));
    await reload();
    onClose();
    location.hash = `#/w/${data}/members`;
  }

  return (
    <Modal title={t('new_group_title')} sub={t('new_group_sub')} onClose={onClose} icon="users" width={600}>
      {atLimit ? (
        <div className="stack">
          <div className="alert-box warn">
            <Icon name="shield" size={18} />
            <span>{t('limit_reached_msg', { tier: t('tier_' + plan.tier), used: plan.owned_groups, max: plan.limit })}</span>
          </div>
          <p className="muted small">{t('limit_tiers_hint')}</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-primary" onClick={onClose}>{t('close')}</button>
          </div>
        </div>
      ) : (
        <form className="form" onSubmit={create}>
          <GroupFields v={v} set={setV} withDisplay />
          <ErrorBox error={error} />
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>{t('cancel')}</button>
            <button className="btn btn-primary" disabled={busy}><Icon name="plus" size={16} />{t('create')}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
