import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { stockTotals, stockOf } from '@/lib/core/helpers';
import { route } from '@/lib/api';

export const GET = route(async () => {
  await requirePermission('stock.read');
  const moves = await db.stockMove.findMany({ select: { code: true, type: true, qty: true } });
  const t = stockTotals(moves);
  return Response.json([...t.keys()].map(code => ({ code, in: t.get(code)!.in, out: t.get(code)!.out, stock: stockOf(code, t) })));
});

const Body = z.object({ code: z.string(), type: z.enum(['IN', 'OUT']), qty: z.coerce.number().int().positive().max(1_000_000), note: z.string().max(200).optional() });
/** Explicit "Add to stock" action (never automatic on generate). */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('stock.write');
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Enter a quantity of 1 or more.' }, { status: 422 });
  if (!await db.itemRecord.findUnique({ where: { code: b.data.code } })) return Response.json({ error: 'Unknown code' }, { status: 404 });
  const m = await db.stockMove.create({ data: { ...b.data, createdBy: s.uid } });
  await db.auditLog.create({ data: { userId: s.uid, action: 'stock.' + b.data.type.toLowerCase(), detail: { code: b.data.code, qty: b.data.qty } } });
  return Response.json(m, { status: 201 });
});
