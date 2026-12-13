/** Decorative Jaipur skyline + camel at the bottom of the sidebar (drawn here, no image file). */
export function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 260 120" role="img" aria-label="Jaipur skyline" preserveAspectRatio="xMidYMax meet">
      <path d="M0 96 C60 70 140 78 260 62 L260 120 L0 120Z" style={{ fill: 'var(--r6)' }} opacity=".9" />
      <path d="M0 106 C70 88 150 96 260 80 L260 120 L0 120Z" fill="#ef7fa0" opacity=".55" />
      <g fill="#d9b25f">
        <rect x="14" y="62" width="86" height="34" />
        <path d="M14 62 h86 v-6 h-86z" />
        {[20, 34, 48, 62, 76, 90].map(x => <path key={x} d={`M${x} 62 v-10 a3 3 0 0 1 6 0 v10z`} />)}
        <path d="M34 56 v-16 a12 12 0 0 1 24 0 v16z" /><rect x="45" y="20" width="2" height="8" /><circle cx="46" cy="19" r="2" />
        <path d="M60 56 v-10 a9 9 0 0 1 18 0 v10z" />
        <path d="M10 96 v-26 a6 6 0 0 1 12 0 v26z" /><path d="M92 96 v-26 a6 6 0 0 1 12 0 v26z" />
      </g>
      <g style={{ fill: 'var(--g9)' }} opacity=".85">{[26, 42, 58, 74, 90].map(x => <path key={x} d={`M${x} 96 v-14 a4 4 0 0 1 8 0 v14z`} />)}</g>
      <g fill="#d9b25f">
        <path d="M150 96 c0-8 2-14 4-18 l-2-10 c-2-2 0-4 3-3 l6 3 c4-2 7 0 7 4 l-1 6 c8 0 14 2 20 6 l6-14 c1-3 5-3 5 0 l-2 17 c2 5 2 10 2 16 h-4 l-2-10 c-8 2-18 2-26 0 l-2 10z" />
      </g>
      <path d="M0 112 C70 98 150 106 260 92 L260 120 L0 120Z" fill="#d9738f" opacity=".7" />
    </svg>
  );
}
