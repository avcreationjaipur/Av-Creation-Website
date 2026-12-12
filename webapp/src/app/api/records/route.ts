import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { generateCode } from '@/lib/core/coding';
import { nextSerial, parseMrp, stockTotals, stockOf } from '@/lib/core/helpers';
import { route } from '@/lib/api';
import { ratesVisible } from '@/lib/auth/pin';
import { audit } from '@/lib/audit';

export const GET = route(async (req: Request) => {
  const sess = await requirePermission('record.read');
  const q = new URL(req.url).searchParams;
  // Helper for the serial auto-advance in the form: ?next=JKT&month=12&year=26
  if (q.get('next')) {
    const rows = await db.itemRecord.findMany({ where: { itemCode: q.get('next')!, month: q.get('month') ?? '', year: q.get('year') ?? '' }, select: { itemCode: true, month: true, year: true, serial: true } });
    return Response.json({ serial: nextSerial(rows, q.get('next')!, q.get('month') ?? '', q.get('year') ?? '') });
  }
  const [recs, moves, photos] = await Promise.all([db.itemRecord.findMany({ orderBy: { createdAt: 'desc' }, take: 5000 }), db.stockMove.findMany({ select: { code: true, type: true, qty: true } }), db.itemPhoto.findMany({ select: { code: true } })]);
  const hasPhoto = new Set(photos.map(p => p.code));
  const t = stockTotals(moves);
  const show = await ratesVisible(sess);
  return Response.json(recs.map(r => ({ ...r, rate: show ? r.rate : null, hasPhoto: hasPhoto.has(r.code), mrp: r.mrp === null ? null : Number(r.mrp), stock: stockOf(r.code, t) })));
});

const Body = z.object({ itemCode: z.string(), month: z.coerce.number(), year: z.union([z.string(), z.number()]), serial: z.union([z.string(), z.number()]), rate: z.union([z.string(), z.number()]), mrp: z.union([z.string(), z.number()]).optional(), device: z.string().max(60).optional() });

/** Generate + save a code. Stock is NOT added here (separate action, as in the current tool). */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('record.create');
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ errors: ['Invalid input'] }, { status: 400 });
  const g = generateCode(b.data);
  if (!g.ok) return Response.json({ errors: g.errors }, { status: 422 });
  const mrp = parseMrp(b.data.mrp);
  if (mrp === null) return Response.json({ errors: ['MRP must be a positive amount (up to 2 decimals).'] }, { status: 422 });
  const item = await db.item.findUnique({ where: { code: g.parts.itemCode } });
  if (!item) return Response.json({ errors: [`Item code ${g.parts.itemCode} does not exist. Add it under Items first.`] }, { status: 422 });
  const exists = await db.itemRecord.findUnique({ where: { code: g.code } });
  if (exists) return Response.json({ errors: [`Code ${g.code} already exists.`] }, { status: 409 });
  const rec = await db.itemRecord.create({ data: { code: g.code, itemCode: item.code, itemName: item.name, month: g.parts.month, year: g.parts.year, serial: g.parts.serial, rate: g.parts.rate, rateCode: g.parts.rateCode, mrp: mrp === '' ? null : mrp, device: b.data.device, createdBy: s.uid } });
  await audit(s.uid, 'record.create', { code: rec.code });
  return Response.json(rec, { status: 201 });
});

/** Change or remove the MRP of a saved code. Body: { mrp: "999" | "" } */
export const PATCH = route(async (req: Request) => {
  const s = await requirePermission('record.create');
  const code = new URL(req.url).searchParams.get('code') ?? '';
  const b = await req.json().catch(() => null) as { mrp?: unknown } | null;
  const mrp = parseMrp(b?.mrp);
  if (mrp === null) return Response.json({ error: 'MRP must be a number like 999 or 999.50' }, { status: 422 });
  if (!await db.itemRecord.findUnique({ where: { code } })) return Response.json({ error: 'Unknown code' }, { status: 404 });
  await db.itemRecord.update({ where: { code }, data: { mrp: mrp === '' ? null : mrp } });
  await audit(s.uid, 'record.mrp', { code, mrp });
  return Response.json({ ok: true });
});

/** Delete a saved code. Its stock entries stay in the log (same as the original tool). */
export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('record.delete');
  const code = new URL(req.url).searchParams.get('code') ?? '';
  const r = await db.itemRecord.deleteMany({ where: { code } });
  if (!r.count) return Response.json({ error: 'Unknown code' }, { status: 404 });
  await db.itemPhoto.deleteMany({ where: { code } });
  await audit(s.uid, 'record.delete', { code });
  return Response.json({ ok: true });
});
