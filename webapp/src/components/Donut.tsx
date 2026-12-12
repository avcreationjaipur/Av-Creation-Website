const COLORS = ['#0b4a35', '#e0527a', '#2f8f6b', '#f08fab', '#6fb89a', '#b23a5e', '#9fd3bd', '#f6c3d1'];
export const donutColor = (i: number) => COLORS[i % COLORS.length];

/** Simple SVG donut. Slices smaller than 0.5% are still drawn as a hairline. Colours repeat after 8 slices. */
export function Donut({ data, centre, size = 170 }: { data: { label: string; value: number }[]; centre?: string; size?: number }) {
  const total = data.reduce((a, d) => a + d.value, 0); const r = 60, c = 2 * Math.PI * r; let off = 0;
  return (
    <div className="donutwrap">
      <svg width={size} height={size} viewBox="0 0 160 160" role="img" aria-label={'Chart: ' + data.map(d => `${d.label} ${d.value}`).join(', ')}>
        <circle cx="80" cy="80" r={r} fill="none" stroke="#eef3f0" strokeWidth="22" />
        {total > 0 && data.map((d, i) => { const len = (d.value / total) * c; const el = <circle key={d.label} cx="80" cy="80" r={r} fill="none" stroke={donutColor(i)} strokeWidth="22" strokeDasharray={`${Math.max(len, 0.8)} ${c}`} strokeDashoffset={-off} transform="rotate(-90 80 80)" />; off += len; return el; })}
        {centre && <text x="80" y="86" textAnchor="middle" fontSize="20" fontWeight="700" fill="#0b4a35">{centre}</text>}
      </svg>
      <ul className="donutleg">{data.map((d, i) => <li key={d.label}><i style={{ background: donutColor(i) }} />{d.label}<b>{total ? Math.round((d.value / total) * 100) : 0}%</b></li>)}</ul>
    </div>
  );
}
