/** Small smooth area wave for KPI cards. Needs at least 2 points; a flat series draws a flat line. */
export function Spark({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return null;
  const W = 120, H = 34, mn = Math.min(...data), mx = Math.max(...data), rg = mx - mn || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * W, H - 4 - ((v - mn) / rg) * (H - 10)] as const);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], cx = (x0 + x1) / 2; d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`; }
  return <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true"><path d={`${d} L${W},${H} L0,${H} Z`} fill={color} opacity=".16" /><path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" /></svg>;
}
