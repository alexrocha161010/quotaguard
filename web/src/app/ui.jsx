import { useState } from 'react';
import { t, locale } from './i18n.js';

export const fmtNum = (n) =>
  new Intl.NumberFormat(locale(), { notation: n >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n || 0);

export const fmtDate = (d) => (d ? new Date(d).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) : t('never'));

export const fmtDay = (d) => new Date(d + 'T12:00:00').toLocaleDateString(locale(), { day: '2-digit', month: '2-digit' });

export function Logo({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#111a2e" />
      <path d="M6 19a10 10 0 0 1 20 0" fill="none" stroke="#2dd4bf" strokeWidth="3" strokeLinecap="round" />
      <path d="M16 19l5-6" stroke="#e2e8f0" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="16" cy="19" r="2.4" fill="#e2e8f0" />
    </svg>
  );
}

export function ErrorBox({ error }) {
  if (!error) return null;
  return <div className="error" role="alert">{error}</div>;
}

export function QuotaPill({ pct }) {
  if (pct == null) return <span className="muted">—</span>;
  const n = Number(pct);
  const cls = n < 10 ? 'pill bad' : n < 25 ? 'pill warn' : 'pill ok';
  return <span className={cls}>{t('left', { n: Math.round(n) })}</span>;
}

export function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-sm" onClick={async () => {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    }}>{done ? t('copied') : t('copy')}</button>
  );
}

// Barras por dia, com dias sem uso preenchidos com zero.
export function DailyChart({ rows, days }) {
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
  const max = Math.max(1, ...series.map((s) => s.total));
  const W = 720, H = 180, pad = 24, bw = (W - pad) / series.length;
  const labelEvery = Math.ceil(series.length / 8);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label={t('chart_daily')}>
      <line x1={pad} y1={H} x2={W} y2={H} stroke="var(--line)" />
      <text x={0} y={12} className="axis">{fmtNum(max)}</text>
      {series.map((s, i) => {
        const h = (s.total / max) * (H - 20);
        const x = pad + i * bw + bw * 0.15;
        return (
          <g key={s.day}>
            <rect x={x} y={H - h} width={bw * 0.7} height={Math.max(h, s.total ? 2 : 0)} rx="3" fill="var(--accent)">
              <title>{`${fmtDay(s.day)}: ${fmtNum(s.total)}`}</title>
            </rect>
            {i % labelEvery === 0 && <text x={x + bw * 0.35} y={H + 16} textAnchor="middle" className="axis">{fmtDay(s.day)}</text>}
          </g>
        );
      })}
    </svg>
  );
}
