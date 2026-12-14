import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { stockTotals, stockOf } from '@/lib/core/helpers';
import { LOW_STOCK } from '@/lib/core/lowstock';
import { branchScope } from '@/lib/branch';

/** Bell in the top bar: how many saved codes are low on stock (1 to LOW_STOCK pieces). */
export const GET = route(async () => {
  await requirePermission('stock.read');
  const [recs, items, moves] = await Promise.all([db.itemRecord.findMany({ where: { deleted: false }, select: { code: true, branch: true, itemCode: true, minStock: true } }), db.item.findMany({ where: { deleted: false }, select: { code: true, minStock: true } }), db.stockMove.findMany({ select: { code: true, type: true, qty: true, location: true } })]);
  const sc = await branchScope(moves); const t = stockTotals(moves.filter(sc.move)); let low = 0; const min = new Map(items.map(i => [i.code, i.minStock]));
  for (const r of recs.filter(sc.rec)) { const n = stockOf(r.code, t); if (n > 0 && n <= (r.minStock ?? min.get(r.itemCode) ?? LOW_STOCK)) low++; }
  return Response.json({ low });
});
