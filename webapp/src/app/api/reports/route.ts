import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { ratesVisible } from '@/lib/auth/pin';
import { stockTotals, stockOf } from '@/lib/core/helpers';
import { route } from '@/lib/api';
import { branchScope } from '@/lib/branch';
import { IST, DAY } from '@/lib/format';

const key = (t: number) => new Date(t + IST).toISOString().slice(0, 10);
const startOf = (ymd: string) => new Date(Date.parse(ymd + 'T00:00:00Z') - IST); // IST midnight

/** Reports & Analytics: real numbers for a date range (IST days, max 92). Stock figures are "now"; movement and generation figures follow the range. */
export const GET = route(async (req: Request) => {
  const s = await requirePermission('stock.read');
  const show = await ratesVisible(s);
  const sp = new URL(req.url).searchParams;
  const ok = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
  const todayKey = key(Date.now());
  let to = ok(sp.get('to')) ?? todayKey; let from = ok(sp.get('from')) ?? key(Date.now() - 29 * DAY);
  if (from > to) [from, to] = [to, from];
  if ((Date.parse(to) - Date.parse(from)) / DAY > 91) from = key(Date.parse(to) - 91 * DAY);
  const a = startOf(from), b = new Date(startOf(to).getTime() + DAY);

  const [recsAll, movesAll, items] = await Promise.all([
    db.itemRecord.findMany({ where: { deleted: false }, select: { code: true, branch: true, itemCode: true, itemName: true, rate: true, mrp: true, design: true, minStock: true, createdAt: true } }),
    db.stockMove.findMany({ select: { code: true, type: true, qty: true, createdAt: true, location: true } }),
    db.item.findMany({ where: { deleted: false }, select: { code: true, minStock: true } }),
  ]);
  const sc = await branchScope(movesAll); const recs = recsAll.filter(sc.rec), moves = movesAll.filter(sc.move); // only the branch chosen in the top bar
  const minOf = new Map(items.map(i => [i.code, i.minStock]));
  const t = stockTotals(moves);
  const nameOf = new Map(recs.map(r => [r.code, r.itemName]));

  // stock now
  let pieces = 0, mrpV = 0, rateV = 0;
  const byItem = new Map<string, { name: string; codes: number; pieces: number; mrp: number; rate: number }>();
  const byDesign = new Map<string, number>(); const low: { code: string; name: string; stock: number; min: number }[] = [];
  for (const r of recs) {
    const n = stockOf(r.code, t); pieces += n; mrpV += n * Number(r.mrp ?? 0); rateV += n * r.rate;
    const o = byItem.get(r.itemName) ?? { name: r.itemName, codes: 0, pieces: 0, mrp: 0, rate: 0 };
    o.codes++; o.pieces += n; o.mrp += n * Number(r.mrp ?? 0); o.rate += n * r.rate; byItem.set(r.itemName, o);
    if (n > 0) byDesign.set(r.design || 'No design', (byDesign.get(r.design || 'No design') ?? 0) + n);
    const min = r.minStock ?? minOf.get(r.itemCode) ?? 2; if (n > 0 && n <= min) low.push({ code: r.code, name: r.itemName, stock: n, min });
  }
  // movement + generation in range
  const days: { date: string; label: string; in: number; out: number; codes: number }[] = []; const idx = new Map<string, (typeof days)[number]>();
  for (let d = Date.parse(from); d <= Date.parse(to); d += DAY) { const dt = new Date(d); const o = { date: dt.toISOString().slice(0, 10), label: dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' }), in: 0, out: 0, codes: 0 }; days.push(o); idx.set(o.date, o); }
  let inQ = 0, outQ = 0, made = 0; const sold = new Map<string, number>();
  for (const m of moves) if (m.createdAt >= a && m.createdAt < b) { const o = idx.get(key(m.createdAt.getTime())); if (!o) continue; if (m.type === 'IN') { o.in += m.qty; inQ += m.qty; } else { o.out += m.qty; outQ += m.qty; const n = nameOf.get(m.code); if (n) sold.set(n, (sold.get(n) ?? 0) + m.qty); } }
  for (const r of recs) if (r.createdAt >= a && r.createdAt < b) { const o = idx.get(key(r.createdAt.getTime())); if (o) { o.codes++; made++; } }
  return Response.json({
    from, to, ratesShown: show,
    kpi: { codes: recs.length, items: byItem.size, pieces, mrpValue: mrpV, rateValue: show ? rateV : null, inQty: inQ, outQty: outQ, made, low: low.length },
    days,
    byItem: [...byItem.values()].sort((x, y) => y.pieces - x.pieces).map(i => ({ ...i, rate: show ? i.rate : null })),
    byDesign: [...byDesign.entries()].map(([name, pieces]) => ({ name, pieces })).sort((x, y) => y.pieces - x.pieces),
    top: [...sold.entries()].map(([name, qty]) => ({ name, qty })).sort((x, y) => y.qty - x.qty).slice(0, 5),
    low: low.sort((x, y) => x.stock - y.stock).slice(0, 50),
  });
});
