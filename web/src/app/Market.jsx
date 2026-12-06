import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase.js';
import { t, errText } from './i18n.js';
import { useGroups, seatSplit } from './groups.js';
import { CATEGORIES, findService } from './catalog.js';
import { ErrorBox, Icon, Modal, AvatarStack, GroupIcon, fmtMoney, timeAgo } from './ui.jsx';

// ------------------------------------------------------------------ vitrine (#/explorar)

export default function Explore({ cat, initialQuery = '' }) {
  const { openCreate } = useGroups();
  const [q, setQ] = useState(initialQuery);
  const [applied, setApplied] = useState(initialQuery);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const scroller = useRef(null);
  const [edge, setEdge] = useState({ l: true, r: false });
  const onScroll = () => { const el = scroller.current; if (el) setEdge({ l: el.scrollLeft < 8, r: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 }); };
  useEffect(() => { onScroll(); window.addEventListener('resize', onScroll); return () => window.removeEventListener('resize', onScroll); }, []);
  const category = CATEGORIES.some((c) => c.id === cat) ? cat : null;

  useEffect(() => {
    let alive = true;
    setRows(null);
    supabase.rpc('qv_market_list', { p_category: category, p_query: applied || null }).then(({ data, error }) => {
      if (!alive) return;
      if (error) setError(errText(error));
      setRows(data || []);
    });
    return () => { alive = false; };
  }, [category, applied]);

  // busca enquanto digita, com pequeno atraso
  useEffect(() => { const h = setTimeout(() => setApplied(q.trim()), 300); return () => clearTimeout(h); }, [q]);

  const go = (id) => { location.hash = id ? `#/explorar/${id}` : '#/explorar'; };
  const scroll = (d) => scroller.current?.scrollBy({ left: d * 320, behavior: 'smooth' });

  return (
    <div className="stack market">
      <div className="mk-hero">
        <h1>{t('mk_title')}</h1>
        <form className="mk-search" onSubmit={(e) => { e.preventDefault(); setApplied(q.trim()); }}>
          <Icon name="search" size={19} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('mk_search_ph')} aria-label={t('mk_search_ph')} />
          {q && <button type="button" className="icon-btn" aria-label={t('close')} onClick={() => { setQ(''); setApplied(''); }}><Icon name="x" size={17} /></button>}
          <button className="btn btn-primary" aria-label={t('search')}><Icon name="search" size={18} /></button>
        </form>
      </div>

      <div className="mk-cats-wrap">
        <h3>{t('mk_categories')}</h3>
        <div className="mk-cats-row">
          {!edge.l && <button className="icon-btn mk-arrow l" onClick={() => scroll(-1)} aria-label="‹"><Icon name="back" size={16} /></button>}
          <div className="mk-cats" ref={scroller} onScroll={onScroll}>
            <button className={'mk-cat' + (!category ? ' on' : '')} onClick={() => go(null)}><Icon name="grid" size={18} />{t('cat_all')}</button>
            {CATEGORIES.map((c) => (
              <button key={c.id} className={'mk-cat' + (category === c.id ? ' on' : '')} onClick={() => go(c.id)}>
                <Icon name={c.icon} size={18} />{t('cat_' + c.id)}
              </button>
            ))}
          </div>
          {!edge.r && <button className="icon-btn mk-arrow r" onClick={() => scroll(1)} aria-label="›"><Icon name="right" size={16} /></button>}
        </div>
      </div>

      <ErrorBox error={error} />
      {rows === null ? (
        <div className="mk-grid">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="mk-card skel" />)}</div>
      ) : (
        <>
          {rows.length > 0 && <div className="mk-grid">{rows.map((g) => <MarketCard key={g.id} g={g} />)}</div>}
          <div className="mk-end">
            <p className="muted">{rows.length ? t('mk_end') : t('mk_none')}</p>
            <button className="btn btn-primary" onClick={openCreate}><Icon name="plus" size={17} />{t('create_group')}</button>
          </div>
        </>
      )}
    </div>
  );
}

const perSeatOf = (g) => seatSplit(g).perSeat;

function seatText(free) {
  if (free <= 0) return t('mk_full');
  return free === 1 ? t('mk_last_seat') : t('mk_seats', { n: free });
}

function MarketStatus({ g, free }) {
  if (g.my_status === 'member') return <span className="pill ok">{t('mk_member')}</span>;
  if (g.my_status === 'pending') return <span className="pill warn">{t('mk_pending')}</span>;
  if (free <= 0) return <span className="pill none">{t('mk_full_pill')}</span>;
  return <span className="pill soft">{t('mk_open')}</span>;
}

function MarketCard({ g }) {
  const free = g.max_members - g.seats_used;
  const ps = perSeatOf(g);
  const svc = findService(g.subscription_name);
  return (
    <a className={'mk-card' + (free <= 0 ? ' full' : '')} href={`#/g/${g.id}`}>
      <span className="mk-cat-tag"><Icon name={(CATEGORIES.find((c) => c.id === g.category) || {}).icon || 'sparkle'} size={13} />{t('cat_' + g.category)}</span>
      <div className="mk-ico">
        <GroupIcon name={g.name} color={g.color} size={64} />
        {svc && <span className="svc-dot badge" style={{ background: svc.color }} title={svc.name}>{svc.name[0]}</span>}
      </div>
      <b className="mk-name" title={g.name}>{g.name}</b>
      <small className="mk-sub">{g.subscription_name || '—'}</small>
      <span className="mk-seats">{seatText(free)}</span>
      <span className="mk-price">{ps != null ? fmtMoney(ps, g.currency) : t('mk_price_free')}{ps != null && <small>{t('mk_per_month')}</small>}</span>
      <MarketStatus g={g} free={free} />
    </a>
  );
}

// ------------------------------------------------------------------ página do grupo (#/g/<id>)

export function GroupPage({ id }) {
  const [g, setG] = useState(undefined);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data, error } = await supabase.rpc('qv_market_group', { p_workspace_id: id });
    if (error) setError(errText(error));
    setG(data || null);
  };
  useEffect(() => { load(); }, [id]); // eslint-disable-line

  if (g === undefined) return <div className="muted">{t('loading')}</div>;
  if (!g) return (
    <div className="stack">
      <a className="back-link" href="#/explorar"><Icon name="back" size={16} />{t('mk_back')}</a>
      <div className="card pad-lg"><h2>{t('mk_gone')}</h2><p className="muted">{t('mk_gone_body')}</p></div>
    </div>
  );

  const free = g.max_members - g.seats_used;
  const { perSeat: ps, paying, ownerPays } = seatSplit(g);
  const cat = CATEGORIES.find((c) => c.id === g.category);

  async function cancel() {
    setBusy(true);
    const { error } = await supabase.rpc('qv_cancel_join_request', { p_request_id: g.my_request_id });
    setBusy(false);
    if (error) return setError(errText(error));
    load();
  }

  return (
    <div className="stack">
      <a className="back-link" href="#/explorar"><Icon name="back" size={16} />{t('mk_back')}</a>
      <div className="gp">
        <div className="card gp-main">
          <div className="gp-head">
            <GroupIcon name={g.name} color={g.color} size={72} />
            <div>
              <span className="mk-cat-tag static"><Icon name={cat?.icon || 'sparkle'} size={13} />{t('cat_' + g.category)}</span>
              <h1>{g.name}</h1>
              <p className="muted">{g.subscription_name || '—'}</p>
            </div>
          </div>
          {g.description ? <p className="gp-desc">{g.description}</p> : <p className="muted">{t('mk_no_desc')}</p>}
          <div className="gp-facts">
            <div><Icon name="user" size={17} /><span><small>{t('mk_owner')}</small><b>{g.owner_name}</b></span></div>
            <div><Icon name="users" size={17} /><span><small>{t('max_members')}</small><b>{t('seats', { used: g.seats_used, max: g.max_members })}</b></span></div>
            {g.listed_at && <div><Icon name="clock" size={17} /><span><small>{t('mk_listed')}</small><b>{timeAgo(g.listed_at)}</b></span></div>}
          </div>
          <div className="gp-members">
            <AvatarStack names={g.members} free={Math.max(0, free)} size={40} max={8} />
          </div>
        </div>

        <aside className="card gp-side">
          <span className="muted small">{t('mk_per_seat')}</span>
          <div className="gp-price">{ps != null ? fmtMoney(ps, g.currency) : t('mk_price_free')}{ps != null && <small>{t('mk_per_month')}</small>}</div>
          {ps != null && <small className="muted">{t(ownerPays ? 'mk_total' : 'mk_total_exempt', { v: fmtMoney(Number(g.monthly_price), g.currency), n: paying })}</small>}
          <span className="gp-seats">{seatText(free)}</span>
          <ErrorBox error={error} />
          {g.my_status === 'member' ? (
            <a className="btn btn-primary btn-lg block" href={`#/w/${g.id}`}><Icon name="right" size={17} />{t('mk_open_group')}</a>
          ) : g.my_status === 'pending' ? (
            <>
              <div className="alert-box info"><Icon name="clock" size={16} /> {t('mk_pending_body')}</div>
              <button className="btn btn-ghost block" disabled={busy} onClick={cancel}>{t('mk_cancel')}</button>
            </>
          ) : (
            <button className="btn btn-primary btn-lg block" disabled={free <= 0} onClick={() => setAsking(true)}>
              <Icon name="send" size={17} />{free <= 0 ? t('mk_full_pill') : t('mk_request')}
            </button>
          )}
          <p className="muted small gp-note"><Icon name="shield" size={14} /> {t('mk_note')}</p>
        </aside>
      </div>
      {asking && <RequestModal g={g} onClose={() => setAsking(false)} onDone={() => { setAsking(false); load(); }} />}
    </div>
  );
}

function RequestModal({ g, onClose, onDone }) {
  const [v, setV] = useState({ name: '', contact: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = (k) => (e) => setV({ ...v, [k]: e.target.value });

  async function send(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await supabase.rpc('qv_request_join', {
      p_workspace_id: g.id, p_display_name: v.name || null, p_message: v.message || null, p_contact: v.contact || null,
    });
    setBusy(false);
    if (error) return setError(errText(error));
    onDone();
  }

  return (
    <Modal title={t('mk_request_title', { name: g.name })} sub={t('mk_request_sub')} onClose={onClose} icon="send" width={520}>
      <form className="form" onSubmit={send}>
        <label>{t('your_name')}<input maxLength={80} autoFocus value={v.name} onChange={field('name')} /></label>
        <label>{t('mk_contact')}<input maxLength={80} placeholder={t('mk_contact_ph')} value={v.contact} onChange={field('contact')} /></label>
        <label>{t('mk_message')}<textarea rows={3} maxLength={300} placeholder={t('mk_message_ph')} value={v.message} onChange={field('message')} /></label>
        <small className="muted hint">{t('mk_privacy')}</small>
        <ErrorBox error={error} />
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>{t('cancel')}</button>
          <button className="btn btn-primary" disabled={busy}><Icon name="send" size={16} />{t('mk_send')}</button>
        </div>
      </form>
    </Modal>
  );
}

// ------------------------------------------------------------------ pedidos (aba Vagas & membros)

export function JoinRequests({ ws, free, onChange }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);

  const load = async () => {
    const { data } = await supabase.rpc('qv_join_requests', { p_workspace_id: ws.id });
    setRows(data || []);
  };
  useEffect(() => { load(); }, [ws.id]); // eslint-disable-line

  async function decide(r, approve) {
    if (!approve && !confirm(t('rq_confirm_decline', { name: r.display_name }))) return;
    setBusy(r.id); setError('');
    const { error } = await supabase.rpc('qv_decide_join_request', { p_request_id: r.id, p_approve: approve });
    setBusy(null);
    if (error) return setError(errText(error));
    await load(); onChange?.();
  }

  if (!rows.length) return null;
  return (
    <div className="card rq-card">
      <div className="card-head">
        <h3><Icon name="inbox" size={18} />{t('rq_title')} <span className="count">{rows.length}</span></h3>
        <span className="muted small">{t('rq_sub')}</span>
      </div>
      <ErrorBox error={error} />
      <div className="rq-list">
        {rows.map((r) => (
          <div className="rq" key={r.id}>
            <GroupIcon name={r.display_name} color="slate" size={42} />
            <div className="rq-main">
              <b>{r.display_name}</b>
              <small className="muted">{r.email}{r.contact ? ` · ${r.contact}` : ''} · {timeAgo(r.created_at)}</small>
              {r.message && <p className="rq-msg">“{r.message}”</p>}
            </div>
            <div className="rq-act">
              <button className="btn btn-ghost btn-sm" disabled={busy === r.id} onClick={() => decide(r, false)}>{t('rq_decline')}</button>
              <button className="btn btn-primary btn-sm" disabled={busy === r.id || free <= 0} title={free <= 0 ? t('mk_full') : ''}
                onClick={() => decide(r, true)}><Icon name="check" size={15} />{t('rq_approve')}</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
