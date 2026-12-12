import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { generateCode } from '@/lib/core/coding';
import { nextSerial, parseMrp } from '@/lib/core/helpers';
import { route } from '@/lib/api';

export const GET = route(async (req: Request) => {
  await requirePermission('record.read');
  const q = new URL(req.url).searchParams;
  // Helper for the serial auto-advance in the form: ?next=JKT&month=12&year=26
  if (q.get('next')) {
    const rows = await db.itemRecord.findMany({ where: { itemCode: q.get('next')!, month: q.get('month') ?? '', year: q.get('year') ?? '' }, select: { itemCode: true, month: true, year: true, serial: true } });
    return Response.json({ serial: nextSerial(rows, q.get('next')!, q.get('month') ?? '', q.get('year') ?? '') });
  }
  return Response.json(await db.itemRecord.findMany({ orderBy: { createdAt: 'desc' }, take: 500 }));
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
  await db.auditLog.create({ data: { userId: s.uid, action: 'record.create', detail: { code: rec.code } } });
  return Response.json(rec, { status: 201 });
});
