import { useEffect, useRef, useState } from 'react';
import { t, locale } from './i18n.js';

// ------------------------------------------------------------------ formatação

export const fmtNum = (n) =>
  new Intl.NumberFormat(locale(), { notation: n >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n || 0);

export const fmtDate = (d) => (d ? new Date(d).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) : t('never'));

export const fmtDay = (d) => new Date(d + 'T12:00:00').toLocaleDateString(locale(), { day: '2-digit', month: 'short' });

export const fmtMoney = (v, currency = 'BRL') =>
  new Intl.NumberFormat(locale(), { style: 'currency', currency, maximumFractionDigits: v % 1 ? 2 : 0 }).format(v);

export function timeAgo(d) {
  if (!d) return null;
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' });
  if (s < 60) return rtf.format(0, 'second');
  if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  return rtf.format(-Math.round(s / 86400), 'day');
}

// "gemini-4-hydrogen-tiered-high" → "Gemini 4 Hydrogen (High)"; "claude-sonnet-4-5" → "Claude Sonnet 4.5".
const UPPER = new Set(['gpt', 'ai', 'oss', 'xl']);
const TIERS = new Set(['high', 'low', 'medium', 'max', 'mini', 'thinking', 'fast']);
const DROP = new Set(['tiered', 'models', 'latest', 'model']);
export function modelLabel(raw) {
  if (!raw) return '—';
  const parts = String(raw).replace(/^models\//, '').split(/[-_/\s]+/).filter((p) => p && !DROP.has(p.toLowerCase()));
  const words = [];
  const tiers = [];
  for (const p of parts) {
    const low = p.toLowerCase();
    if (/^\d+$/.test(p) && words.length && /^\d+(\.\d+)?$/.test(words[words.length - 1])) {
      words[words.length - 1] += '.' + p; // 4-5 → 4.5
    } else if (TIERS.has(low) && words.length) {
      tiers.push(low[0].toUpperCase() + low.slice(1));
    } else if (UPPER.has(low)) words.push(low.toUpperCase());
    else words.push(/^\d/.test(p) ? p : low[0].toUpperCase() + low.slice(1));
  }
  return words.join(' ') + (tiers.length ? ` (${tiers.join(', ')})` : '');
}

// ------------------------------------------------------------------ cores

export const GROUP_COLORS = {
  teal: ['#0d9488', '#ccfbf1'], indigo: ['#4f46e5', '#e0e7ff'], violet: ['#7c3aed', '#ede9fe'], rose: ['#e11d48', '#ffe4e6'],
  amber: ['#d97706', '#fef3c7'], emerald: ['#059669', '#d1fae5'], sky: ['#0284c7', '#e0f2fe'], slate: ['#475569', '#e2e8f0'],
};
const AVATAR = ['#0d9488', '#4f46e5', '#7c3aed', '#db2777', '#d97706', '#059669', '#0284c7', '#dc2626', '#9333ea', '#2563eb'];

const hash = (s) => [...String(s || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
export const initials = (name) => {
  const p = String(name || '?').trim().split('@')[0].split(/[\s@._-]+/).filter(Boolean);
  return ((p[0]?.[0] || '?') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
};

// ------------------------------------------------------------------ ícones (traço, 24px)

const PATHS = {
  plus: 'M12 5v14M5 12h14',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3',
  bell: 'M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0',
  users: 'M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  key: 'M15 7a4 4 0 1 1-3.9 4.9L3 20v-3h3v-3h3l1.1-1.1A4 4 0 0 1 15 7zM16.5 7.5h.01',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  back: 'M19 12H5M12 19l-7-7 7-7',
  chevron: 'M6 9l6 6 6-6',
  right: 'M9 18l6-6-6-6',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  check: 'M20 6L9 17l-5-5',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  mail: 'M4 4h16v16H4zM22 6l-10 7L2 6',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  more: 'M12 6h.01M12 12h.01M12 18h.01',
  x: 'M18 6L6 18M6 6l12 12',
  zap: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z',
  cpu: 'M9 9h6v6H9zM4 4h16v16H4zM9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3',
  gauge: 'M12 14l4-4M3.3 19a10 10 0 1 1 17.4 0',
  activity: 'M22 12h-4l-3 9L9 3l-3 9H2',
  refresh: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z',
  plug: 'M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4',
  sparkle: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8z',
  wallet: 'M20 7H5a2 2 0 0 1 0-4h13v4M3 5v14a2 2 0 0 0 2 2h15V7M16 14h.01',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  eye: 'M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  chat: 'M21 12a8 8 0 0 1-11.7 7.1L3 21l1.9-6.3A8 8 0 1 1 21 12z',
  code: 'M16 18l6-6-6-6M8 6l-6 6 6 6M14 4l-4 16',
  image: 'M3 5h18v14H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 19',
  video: 'M2 6h14v12H2zM16 10l6-3v10l-6-3',
  music: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  pen: 'M12 19l7-7 3 3-7 7zM18 13l-1.5-7.5L2 2l3.5 14.5L13 18zM2 2l7.6 7.6M11 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5',
  briefcase: 'M3 7h18v13H3zM16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M3 13h18',
  compass: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  minus: 'M5 12h14',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13L22 12v7H2v-7z',
  eyeoff: 'M17.9 17.9A10 10 0 0 1 12 19c-7 0-11-7-11-7a18 18 0 0 1 5.1-5.9M9.9 4.2A9 9 0 0 1 12 4c7 0 11 7 11 7a18 18 0 0 1-2.2 3.2M1 1l22 22',
};

export function Icon({ name, size = 18, stroke = 2, className }) {
  return (
    <svg className={'ico ' + (className || '')} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="qvg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#14b8a6" /><stop offset="1" stopColor="#4f46e5" /></linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#qvg)" />
      <path d="M7 20a9 9 0 0 1 18 0" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" />
      <path d="M16 20l5-6" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="16" cy="20" r="2.5" fill="#fff" />
    </svg>
  );
}

// ------------------------------------------------------------------ peças

export function Avatar({ name, size = 36, ring }) {
  const bg = AVATAR[hash(name) % AVATAR.length];
  return (
    <span className={'avatar' + (ring ? ' ring' : '')} style={{ width: size, height: size, background: bg, fontSize: size * 0.38 }} title={name}>
      {initials(name)}
    </span>
  );
}

export function AvatarStack({ names, free = 0, size = 34, max = 5 }) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;
  const dots = Math.min(free, Math.max(0, max - shown.length), 3);
  return (
    <div className="stack-av">
      {shown.map((n, i) => <Avatar key={i} name={n} size={size} ring />)}
      {extra > 0 && <span className="avatar more ring" style={{ width: size, height: size }}>+{extra}</span>}
      {Array.from({ length: dots }).map((_, i) => (
        <span key={'f' + i} className="avatar free" style={{ width: size, height: size }}><Icon name="plus" size={14} /></span>
      ))}
    </div>
  );
}

export function GroupIcon({ name, color = 'teal', size = 44 }) {
  const [fg, bg] = GROUP_COLORS[color] || GROUP_COLORS.teal;
  return (
    <span className="group-ico" style={{ width: size, height: size, background: bg, color: fg, fontSize: size * 0.4 }}>
      {initials(name)}
    </span>
  );
}

export function ErrorBox({ error }) {
  if (!error) return null;
  return <div className="alert-box bad" role="alert">{error}</div>;
}

const level = (pct) => (pct == null ? 'none' : pct < 10 ? 'bad' : pct < 25 ? 'warn' : 'ok');

export function QuotaPill({ pct, label }) {
  if (pct == null) return <span className="pill none">{label ? `${label} · ` : ''}—</span>;
  const n = Math.round(Number(pct));
  return <span className={'pill ' + level(n)}>{label ? `${label} · ` : ''}{t('left', { n })}</span>;
}

export function QuotaBar({ label, pct }) {
  const n = pct == null ? null : Math.round(Number(pct));
  return (
    <div className="qbar">
      <div className="qbar-top"><span>{label}</span><b className={level(n)}>{n == null ? '—' : t('left', { n })}</b></div>
      <div className={'meter ' + level(n)}><i style={{ width: `${n ?? 0}%` }} /></div>
    </div>
  );
}

export function StatusPill({ status, weekly, five }) {
  if (status === 'suspended') return <span className="pill bad dot">{t('st_suspended')}</span>;
  const vals = [weekly, five].filter((v) => v != null).map(Number);
  if (!vals.length) return <span className="pill none dot">{t('st_nodata')}</span>;
  const n = Math.round(Math.min(...vals));
  if (n < 10) return <span className="pill bad dot">{t('st_bad', { n })}</span>;
  if (n < 25) return <span className="pill warn dot">{t('st_warn', { n })}</span>;
  return <span className="pill ok dot">{t('st_ok')}</span>;
}

export function CopyButton({ text, label, className = 'btn btn-sm' }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={className} onClick={async () => {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    }}><Icon name={done ? 'check' : 'copy'} size={15} />{done ? t('copied') : (label || t('copy'))}</button>
  );
}

export function Modal({ title, sub, onClose, children, width = 480, icon }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: width }}>
        <button className="icon-btn modal-x" onClick={onClose} aria-label={t('close')}><Icon name="x" /></button>
        <div className="modal-head">
          {icon && <span className="modal-ico"><Icon name={icon} size={20} /></span>}
          <div><h2>{title}</h2>{sub && <p className="muted">{sub}</p>}</div>
        </div>
        {children}
      </div>
    </div>
  );
}

// Menu suspenso simples: fecha ao clicar fora.
export function Dropdown({ trigger, children, align = 'right', className = '' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const f = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', f);
    return () => document.removeEventListener('mousedown', f);
  }, [open]);
  return (
    <div className={'dd ' + className} ref={ref}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && <div className={'dd-menu ' + align} onClick={(e) => e.target.closest('[data-close]') && setOpen(false)}>{children}</div>}
    </div>
  );
}

export function Empty({ icon, title, children, action }) {
  return (
    <div className="empty">
      <span className="empty-ico"><Icon name={icon} size={26} /></span>
      <h3>{title}</h3>
      <p className="muted">{children}</p>
      {action}
    </div>
  );
}

// Área por dia com gradiente e tooltip; dias sem uso viram zero.
export function DailyChart({ rows, days }) {
  const [hover, setHover] = useState(null);
  const byDay = new Map();
  for (const r of rows) byDay.set(r.day, (byDay.get(r.day) || 0) + r.total);
  const series = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString('en-CA');
    series.push({ day: key, total: byDay.get(key) || 0 });
  }
  const max = Math.max(1, ...series.map((s) => s.total)) * 1.12;
  const W = 1000, H = 250, L = 58, R = 16, B = 28, T = 12;
  const iw = W - L - R, ih = H - B - T;
  const x = (i) => L + (series.length === 1 ? iw / 2 : (i / (series.length - 1)) * iw);
  const y = (v) => T + ih - (v / max) * ih;
  const line = series.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(s.total).toFixed(1)}`).join(' ');
  const area = `${line} L${x(series.length - 1)},${T + ih} L${x(0)},${T + ih} Z`;
  const labelEvery = Math.ceil(series.length / 7);
  const ticks = [0, 1 / 3, 2 / 3, 1].map((f) => (max / 1.12) * f);
  const h = hover == null ? null : series[hover];

  return (
    <div className="chart-wrap">
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('chart_daily')}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((px - L) / iw) * (series.length - 1));
          setHover(Math.max(0, Math.min(series.length - 1, i)));
        }}>
        <defs>
          <linearGradient id="qva" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#14b8a6" stopOpacity=".28" /><stop offset="1" stopColor="#14b8a6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="qvl" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#14b8a6" /><stop offset="1" stopColor="#4f46e5" />
          </linearGradient>
        </defs>
        {ticks.map((v, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" className="axis">{fmtNum(Math.round(v))}</text>
          </g>
        ))}
        <path d={area} fill="url(#qva)" />
        <path d={line} fill="none" stroke="url(#qvl)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {series.map((s, i) => (i % labelEvery === 0 || i === series.length - 1) && (series.length - 1 - i >= labelEvery / 2 || i === series.length - 1) && (
          <text key={s.day} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === series.length - 1 ? 'end' : 'middle'} className="axis">{fmtDay(s.day)}</text>
        ))}
        {h && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={T + ih} className="cursor" />
            <circle cx={x(hover)} cy={y(h.total)} r="5" fill="#fff" stroke="#0d9488" strokeWidth="2.5" />
          </g>
        )}
      </svg>
      {h && (
        <div className="tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <span>{fmtDay(h.day)}</span><b>{fmtNum(h.total)} tokens</b>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ seletores modernos

// Lista suspensa com teclado (↑ ↓ Enter Esc) e fechamento ao clicar fora.
function usePopup() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const f = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', f);
    return () => document.removeEventListener('mousedown', f);
  }, [open]);
  return { open, setOpen, ref };
}

function scrollActive(list, i) {
  list?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' });
}

// options: [{ value, label, icon?, hint? }]
export function Select({ value, onChange, options, ariaLabel, className = '' }) {
  const { open, setOpen, ref } = usePopup();
  const [act, setAct] = useState(0);
  const listRef = useRef(null);
  const cur = options.find((o) => o.value === value) || options[0];
  const pick = (o) => { onChange(o.value); setOpen(false); };
  useEffect(() => { if (open) { const i = Math.max(0, options.indexOf(cur)); setAct(i); setTimeout(() => scrollActive(listRef.current, i)); } }, [open]); // eslint-disable-line
  const key = (e) => {
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      if (!open) return setOpen(true);
      const n = (act + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      setAct(n); scrollActive(listRef.current, n);
    } else if (e.key === 'Enter' && open) { e.preventDefault(); pick(options[act]); }
    else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
  };
  return (
    <div className={'sel ' + className + (open ? ' open' : '')} ref={ref}>
      <button type="button" className="sel-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)} onKeyDown={key}>
        {cur?.icon && <Icon name={cur.icon} size={17} className="sel-ico" />}
        <span className="sel-val">{cur?.label}</span>
        <Icon name="chevron" size={16} className="sel-car" />
      </button>
      {open && (
        <div className="sel-pop" role="listbox" ref={listRef}>
          {options.map((o, i) => (
            <button type="button" key={o.value} data-i={i} role="option" aria-selected={o.value === value}
              className={'sel-opt' + (i === act ? ' act' : '') + (o.value === value ? ' on' : '')}
              onMouseEnter={() => setAct(i)} onClick={() => pick(o)}>
              {o.icon && <Icon name={o.icon} size={17} />}
              <span>{o.label}{o.hint && <small>{o.hint}</small>}</span>
              {o.value === value && <Icon name="check" size={16} className="sel-check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Campo de texto com sugestões agrupadas; aceita texto livre.
// groups: [{ id, label, icon, items: [{ name, color }] }]
export function Combobox({ value, onChange, onPick, groups, placeholder, ariaLabel, freeLabel }) {
  const { open, setOpen, ref } = usePopup();
  const [act, setAct] = useState(0);
  const listRef = useRef(null);
  const q = value.trim().toLowerCase();
  const exact = groups.some((g) => g.items.some((s) => s.name.toLowerCase() === q));
  const shown = groups
    .map((g) => ({ ...g, items: g.items.filter((s) => !q || exact || s.name.toLowerCase().includes(q) || g.label.toLowerCase().includes(q)) }))
    .filter((g) => g.items.length);
  const flat = shown.flatMap((g) => g.items);
  const pick = (s) => { onChange(s.name); onPick?.(s); setOpen(false); };
  useEffect(() => { setAct(0); }, [q]);
  const key = (e) => {
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      if (!open) return setOpen(true);
      if (!flat.length) return;
      const n = (act + (e.key === 'ArrowDown' ? 1 : -1) + flat.length) % flat.length;
      setAct(n); scrollActive(listRef.current, n);
    } else if (e.key === 'Enter' && open && flat[act] && q && !exact) { e.preventDefault(); pick(flat[act]); }
    else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
    else if (e.key === 'Tab') setOpen(false);
  };
  let i = -1;
  return (
    <div className={'sel combo' + (open ? ' open' : '')} ref={ref}>
      <div className="sel-btn">
        <Icon name="search" size={16} className="sel-ico" />
        <input value={value} placeholder={placeholder} aria-label={ariaLabel} maxLength={60} role="combobox"
          aria-expanded={open} autoComplete="off"
          onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={key}
          onChange={(e) => { onChange(e.target.value); setOpen(true); }} />
        {value
          ? <button type="button" className="sel-clear" aria-label="clear" onClick={() => { onChange(''); setOpen(true); }}><Icon name="x" size={15} /></button>
          : <Icon name="chevron" size={16} className="sel-car" />}
      </div>
      {open && (
        <div className="sel-pop tall" ref={listRef}>
          {shown.map((g) => (
            <div key={g.id} className="sel-group">
              <div className="sel-gl"><Icon name={g.icon} size={14} />{g.label}</div>
              {g.items.map((s) => {
                i += 1;
                const idx = i;
                return (
                  <button type="button" key={s.name} data-i={idx} className={'sel-opt' + (idx === act ? ' act' : '') + (s.name === value ? ' on' : '')}
                    onMouseEnter={() => setAct(idx)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(s)}>
                    <span className="svc-dot" style={{ background: s.color }}>{s.name[0]}</span>
                    <span>{s.name}</span>
                    {s.name === value && <Icon name="check" size={16} className="sel-check" />}
                  </button>
                );
              })}
            </div>
          ))}
          {q && !exact && <div className="sel-free"><Icon name="plus" size={14} />{freeLabel(value.trim())}</div>}
        </div>
      )}
    </div>
  );
}

// Número com − e + (vagas).
export function Stepper({ value, onChange, min = 1, max = 99, ariaLabel }) {
  const v = Number(value) || min;
  return (
    <div className="stepper">
      <button type="button" aria-label="-" disabled={v <= min} onClick={() => onChange(Math.max(min, v - 1))}><Icon name="minus" size={16} /></button>
      <input type="number" min={min} max={max} value={value} aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value === '' ? '' : Math.min(max, Math.max(min, Number(e.target.value))))} />
      <button type="button" aria-label="+" disabled={v >= max} onClick={() => onChange(Math.min(max, v + 1))}><Icon name="plus" size={16} /></button>
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="tg-track"><i /></span>
      <span className="tg-text"><b>{label}</b>{hint && <small className="muted">{hint}</small>}</span>
    </label>
  );
}
