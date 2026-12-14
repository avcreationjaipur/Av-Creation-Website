'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export interface Day { label: string; in: number; out: number; date?: string }
const W = 640, H = 230, L = 44, R = 14, T = 12, B = 28;

function nice(max: number): number { if (max <= 5) return 5; const p = Math.pow(10, Math.floor(Math.log10(max))); const m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }

/** Stock in / stock out per day (real movements). 7 or 30 days. Click a day's points to see that day's movements. */
export function StockChart({ days, fixed }: { days: Day[]; fixed?: boolean }) {
  const [n, setN] = useState<7 | 30>(7);
  const router = useRouter();
  const d = fixed ? days : days.slice(-n);
  const goto = (p: Day) => { if (p.date) router.push(`/stock?from=${p.date}&to=${p.date}`); };
  const top = nice(Math.max(1, ...d.map(x => Math.max(x.in, x.out))));
  const x = (i: number) => L + (d.length === 1 ? 0 : (i * (W - L - R)) / (d.length - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  // smooth curve with horizontal tangents at each point, so it never overshoots the real values
  const line = (k: 'in' | 'out') => d.map((p, i) => { const px = x(i).toFixed(1), py = y(p[k]).toFixed(1); if (!i) return `M${px} ${py}`; const cx = ((x(i - 1) + x(i)) / 2).toFixed(1); return `C${cx} ${y(d[i - 1][k]).toFixed(1)} ${cx} ${py} ${px} ${py}`; }).join(' ');
  const area = (k: 'in' | 'out') => `${line(k)} L${x(d.length - 1).toFixed(1)} ${y(0)} L${x(0).toFixed(1)} ${y(0)} Z`;
  const ticks = [0, 0.5, 1].map(f => Math.round(top * f));
  const every = Math.ceil(d.length / 7);
  const empty = d.every(p => !p.in && !p.out);
  return (
    <div>
      <div className="chart-head">
        <div className="legend"><span><i style={{ background: 'var(--g6)' }} />Stock In</span><span><i style={{ background: 'var(--r6)' }} />Stock Out</span></div>
        {!fixed && <select aria-label="Chart range" value={n} onChange={e => setN(Number(e.target.value) as 7 | 30)}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select>}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Stock in and stock out per day">
        <defs>
          <linearGradient id="gIn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--g6)' }} stopOpacity=".22" /><stop offset="1" style={{ stopColor: 'var(--g6)' }} stopOpacity="0" /></linearGradient>
          <linearGradient id="gOut" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--r6)' }} stopOpacity=".2" /><stop offset="1" style={{ stopColor: 'var(--r6)' }} stopOpacity="0" /></linearGradient>
        </defs>
        {ticks.map(t => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e6ece9" /><text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#6b7a74">{t}</text></g>)}
        <path d={area('in')} fill="url(#gIn)" /><path d={area('out')} fill="url(#gOut)" />
        <path d={line('in')} fill="none" style={{ stroke: 'var(--g6)' }} strokeWidth="2.2" /><path d={line('out')} fill="none" style={{ stroke: 'var(--r6)' }} strokeWidth="2.2" />
        {d.map((p, i) => <g key={p.label} onClick={() => goto(p)} style={p.date ? { cursor: 'pointer' } : undefined}><circle cx={x(i)} cy={y(p.in)} r="3.4" fill="#fff" style={{ stroke: 'var(--g6)' }} strokeWidth="2"><title>{`${p.label}: in ${p.in}${p.date ? ' (click for details)' : ''}`}</title></circle><circle cx={x(i)} cy={y(p.out)} r="3.4" fill="#fff" style={{ stroke: 'var(--r6)' }} strokeWidth="2"><title>{`${p.label}: out ${p.out}${p.date ? ' (click for details)' : ''}`}</title></circle>
          {i % every === 0 && <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#6b7a74">{p.label}</text>}</g>)}
      </svg>
      {empty && <p className="sub" style={{ textAlign: 'center' }}>No stock movement in this period yet.</p>}
    </div>
  );
}
