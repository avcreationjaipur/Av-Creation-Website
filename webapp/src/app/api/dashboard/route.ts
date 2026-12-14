import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
export const GET = route(async () => {
  await requirePermission('record.read');
  const [codes, items, ins, outs] = await Promise.all([db.itemRecord.count({ where: { deleted: false } }), db.item.count({ where: { deleted: false } }), db.stockMove.aggregate({ where: { type: 'IN' }, _sum: { qty: true } }), db.stockMove.aggregate({ where: { type: 'OUT' }, _sum: { qty: true } })]);
  return Response.json({ codes, items, stockPieces: (ins._sum.qty ?? 0) - (outs._sum.qty ?? 0) });
});
