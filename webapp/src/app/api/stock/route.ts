import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { stockTotals, stockOf } from '@/lib/core/helpers';
import { route } from '@/lib/api';
import { ratesVisible } from '@/lib/auth/pin';
import { audit } from '@/lib/audit';
import { locName, stockAtLocation, stockByLocation } from '@/lib/core/location';
import { branchScope } from '@/lib/branch';

export const GET = route(async () => {
  const sess = await requirePermission('stock.read');
  const show = await ratesVisible(sess);
  const minOf = new Map((await db.item.findMany({ where: { deleted: false }, select: { code: true, minStock: true } })).map(i => [i.code, i.minStock]));
  const photoCodes = new Set((await db.itemPhoto.findMany({ select: { code: true } })).map(p => p.code));
  const [moves, recs, recent] = await Promise.all([
    db.stockMove.findMany({ select: { code: true, type: true, qty: true, location: true } }),
    db.itemRecord.findMany({ where: { deleted: false }, select: { code: true, branch: true, itemCode: true, minStock: true, unit: true, itemName: true, month: true, year: true, serial: true, rate: true, mrp: true, design: true }, orderBy: { createdAt: 'desc' }, take: 2000 }),
    db.stockMove.findMany({ orderBy: { createdAt: 'desc' }, take: 60, select: { id: true, code: true, type: true, qty: true, note: true, reverses: true, location: true, createdAt: true } }),
  ]);
  const sc = await branchScope(moves); const bm = moves.filter(sc.move);
  const t = stockTotals(bm);
  const byCode = new Map<string, typeof moves>(); for (const m of bm) { const a = byCode.get(m.code); if (a) a.push(m); else byCode.set(m.code, [m]); }
  const done = await db.stockMove.findMany({ where: { reverses: { in: recent.map(m => m.id) } }, select: { reverses: true } });
  const reversed = new Set(done.map(d => d.reverses));
  return Response.json({
    branch: sc.branch,
    rows: recs.filter(sc.rec).map(r => ({ ...r, minStock: r.minStock ?? minOf.get(r.itemCode) ?? 2, hasPhoto: photoCodes.has(r.code), rate: show ? r.rate : null, mrp: r.mrp === null ? null : Number(r.mrp), in: t.get(r.code)?.in ?? 0, out: t.get(r.code)?.out ?? 0, stock: stockOf(r.code, t), locs: stockByLocation(byCode.get(r.code) ?? []) })),
    moves: recent.filter(sc.move).slice(0, 15).map(m => ({ ...m, location: locName(m.location), reversed: reversed.has(m.id) })),
  });
});

const Body = z.object({ code: z.string(), type: z.enum(['IN', 'OUT']), qty: z.coerce.number().int().positive().max(1_000_000), note: z.string().max(200).optional(), location: z.string().trim().max(60).optional() });

/** Stock of one code at one location, read inside a transaction that already holds the row lock. */
async function stockNow(tx: Pick<typeof db, 'stockMove'>, code: string, loc: string): Promise<number> {
  return stockAtLocation(await tx.stockMove.findMany({ where: { code }, select: { type: true, qty: true, location: true } }), loc);
}

/** Explicit "Add to stock" action (never automatic on generate). Stock Out can never be more than the stock available. */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('stock.write');
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Enter a quantity of 1 or more.' }, { status: 422 });
  const res = await db.$transaction(async tx => {
    const lock = await tx.$queryRaw<{ code: string }[]>`SELECT code FROM ItemRecord WHERE code = ${b.data.code} FOR UPDATE`; // one entry at a time per code
    if (!lock.length) return { err: 'Unknown code', status: 404 } as const;
    const loc = locName(b.data.location);
    const L = await tx.location.findUnique({ where: { name: loc } });
    if (!L || !L.active) return { err: 'Choose an active location / store.', status: 422 } as const;
    if (b.data.type === 'OUT') { const have = await stockNow(tx, b.data.code, loc); if (b.data.qty > have) return { err: `Not enough stock at ${loc}: only ${have} available, you tried to take out ${b.data.qty}.`, status: 422 } as const; }
    return { m: await tx.stockMove.create({ data: { code: b.data.code, type: b.data.type, qty: b.data.qty, note: b.data.note, location: loc, createdBy: s.uid } }) } as const;
  });
  if ('err' in res) return Response.json({ error: res.err }, { status: res.status });
  await audit(s.uid, 'stock.' + b.data.type.toLowerCase(), { code: b.data.code, qty: b.data.qty, location: locName(b.data.location) });
  return Response.json(res.m, { status: 201 });
});
