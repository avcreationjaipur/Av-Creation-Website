import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { stockTotals, stockOf } from '@/lib/core/helpers';
import { route } from '@/lib/api';
import { ratesVisible } from '@/lib/auth/pin';
import { audit } from '@/lib/audit';

export const GET = route(async () => {
  const sess = await requirePermission('stock.read');
  const show = await ratesVisible(sess.uid);
  const [moves, recs, recent] = await Promise.all([
    db.stockMove.findMany({ select: { code: true, type: true, qty: true } }),
    db.itemRecord.findMany({ select: { code: true, itemCode: true, itemName: true, month: true, year: true, serial: true, rate: true, mrp: true }, orderBy: { createdAt: 'desc' }, take: 2000 }),
    db.stockMove.findMany({ orderBy: { createdAt: 'desc' }, take: 15, select: { id: true, code: true, type: true, qty: true, note: true, createdAt: true } }),
  ]);
  const t = stockTotals(moves);
  return Response.json({
    rows: recs.map(r => ({ ...r, rate: show ? r.rate : null, mrp: r.mrp === null ? null : Number(r.mrp), in: t.get(r.code)?.in ?? 0, out: t.get(r.code)?.out ?? 0, stock: stockOf(r.code, t) })),
    moves: recent,
  });
});

const Body = z.object({ code: z.string(), type: z.enum(['IN', 'OUT']), qty: z.coerce.number().int().positive().max(1_000_000), note: z.string().max(200).optional() });
/** Explicit "Add to stock" action (never automatic on generate). */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('stock.write');
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Enter a quantity of 1 or more.' }, { status: 422 });
  if (!await db.itemRecord.findUnique({ where: { code: b.data.code } })) return Response.json({ error: 'Unknown code' }, { status: 404 });
  const m = await db.stockMove.create({ data: { ...b.data, createdBy: s.uid } });
  await audit(s.uid, 'stock.' + b.data.type.toLowerCase(), { code: b.data.code, qty: b.data.qty });
  return Response.json(m, { status: 201 });
});

/** Undo a wrong entry (the "×" in Recent movements). */
export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('stock.write');
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return Response.json({ error: 'id missing' }, { status: 400 });
  const m = await db.stockMove.findUnique({ where: { id } });
  if (!m) return Response.json({ error: 'Not found' }, { status: 404 });
  await db.stockMove.delete({ where: { id } });
  await audit(s.uid, 'stock.undo', { id, code: m.code, type: m.type, qty: m.qty });
  return Response.json({ ok: true });
});
