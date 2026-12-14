import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { generateCode } from '@/lib/core/coding';
import { getRateMap, getRateKeyVer } from '@/lib/rate-key';
import { nextSerial, parseMrp, stockTotals, stockOf } from '@/lib/core/helpers';
import { route } from '@/lib/api';
import { ratesVisible } from '@/lib/auth/pin';
import { branchForNew, branchScope } from '@/lib/branch';
import { audit } from '@/lib/audit';

/** Every serial ever issued for item+month+year: saved codes plus deleted ones (a serial is never reused). */
async function usedSerials(itemCode: string, month: string, year: string) {
  const where = { itemCode, month, year }; const sel = { code: true, itemCode: true, month: true, year: true, serial: true } as const;
  const [a, d] = await Promise.all([db.itemRecord.findMany({ where, select: sel }), db.deletedRecord.findMany({ where, select: sel })]);
  return [...a, ...d];
}

export const GET = route(async (req: Request) => {
  const sess = await requirePermission('record.read');
  const q = new URL(req.url).searchParams;
  // Helper for the serial auto-advance in the form: ?next=JKT&month=12&year=26
  if (q.get('next')) {
    const rows = await usedSerials(q.get('next')!, q.get('month') ?? '', q.get('year') ?? '');
    return Response.json({ serial: nextSerial(rows, q.get('next')!, q.get('month') ?? '', q.get('year') ?? '') });
  }
  const recent = Math.min(50, Math.max(0, Number(q.get('recent')) || 0));
  const [recs, moves, photos] = await Promise.all([db.itemRecord.findMany({ where: { deleted: false }, orderBy: { createdAt: 'desc' }, take: recent || 5000 }), db.stockMove.findMany({ select: { code: true, type: true, qty: true, location: true } }), db.itemPhoto.findMany({ select: { code: true } })]);
  const hasPhoto = new Set(photos.map(p => p.code));
  const sc = await branchScope(moves); const t = stockTotals(moves.filter(sc.move));
  const show = await ratesVisible(sess);
  const isOwner = sess.role === 'OWNER';
  return Response.json(recs.filter(sc.rec).map(r => ({
    ...r, rate: show ? r.rate : null, hasPhoto: hasPhoto.has(r.code), mrp: r.mrp === null ? null : Number(r.mrp), stock: stockOf(r.code, t),
    // Owner-only costing: never sent to anyone else.
    fabricCost: isOwner && r.fabricCost !== null ? Number(r.fabricCost) : null,
    workCost: isOwner && r.workCost !== null ? Number(r.workCost) : null,
    laceCost: isOwner && r.laceCost !== null ? Number(r.laceCost) : null,
    margin: isOwner && r.margin !== null ? Number(r.margin) : null,
    wholesaleRate: isOwner && r.wholesaleRate !== null ? Number(r.wholesaleRate) : null,
  })));
});

const Body = z.object({ itemCode: z.string(), month: z.coerce.number(), year: z.union([z.string(), z.number()]), serial: z.union([z.string(), z.number()]), rate: z.union([z.string(), z.number()]), mrp: z.union([z.string(), z.number()]).optional(), design: z.string().max(40).optional(), fabricType: z.string().max(40).optional(), device: z.string().max(60).optional(),
  fabricCost: z.union([z.string(), z.number()]).optional(), workCost: z.union([z.string(), z.number()]).optional(), laceCost: z.union([z.string(), z.number()]).optional(), margin: z.union([z.string(), z.number()]).optional() });

/** Generate + save a code. Stock is NOT added here (separate action, as in the current tool). */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('record.create');
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ errors: ['Invalid input'] }, { status: 400 });
  const g = generateCode(b.data, await getRateMap());
  if (!g.ok) return Response.json({ errors: g.errors }, { status: 422 });
  const mrp = parseMrp(b.data.mrp);
  if (mrp === null) return Response.json({ errors: ['MRP must be a positive amount (up to 2 decimals).'] }, { status: 422 });
  const item = await db.item.findFirst({ where: { code: g.parts.itemCode, deleted: false } });
  if (!item) return Response.json({ errors: [`Item code ${g.parts.itemCode} does not exist. Add it under Items first.`] }, { status: 422 });
  const exists = await db.itemRecord.findUnique({ where: { code: g.code } });
  if (exists) return Response.json({ errors: [`Code ${g.code} already exists.`] }, { status: 409 });
  const design = (b.data.design ?? '').trim();
  if (design && !(await db.design.findUnique({ where: { name: design } }))) return Response.json({ errors: ['Unknown design. Add it first.'] }, { status: 422 });
  const fabricType = (b.data.fabricType ?? '').trim();
  if (fabricType && !(await db.fabric.findUnique({ where: { name: fabricType } }))) return Response.json({ errors: ['Unknown fabric. Add it first.'] }, { status: 422 });
  const clash = (await usedSerials(g.parts.itemCode, g.parts.month, g.parts.year)).find(r => Number(r.serial) === Number(g.parts.serial));
  if (clash) return Response.json({ errors: [`Serial ${g.parts.serial} is already used for this item and month (${clash.code}). A serial is never reused – use the next one.`] }, { status: 409 });
  // Owner-only costing: silently ignored for anyone else, even if sent. Wholesale Rate is always auto = sum of the four.
  let costs: { fabricCost?: number | null; workCost?: number | null; laceCost?: number | null; margin?: number | null; wholesaleRate?: number | null } = {};
  if (s.role === 'OWNER') {
    for (const [k, v] of [['fabricCost', b.data.fabricCost], ['workCost', b.data.workCost], ['laceCost', b.data.laceCost], ['margin', b.data.margin]] as const) {
      if (v === undefined) continue;
      const n = parseMrp(v);
      if (n === null) return Response.json({ errors: [`${k === 'fabricCost' ? 'Fabric Cost' : k === 'workCost' ? 'Work on Fabric' : k === 'laceCost' ? 'Lace' : 'Margin'} must be a positive amount (up to 2 decimals).`] }, { status: 422 });
      costs[k] = n === '' ? null : n;
    }
    const parts = [costs.fabricCost, costs.workCost, costs.laceCost, costs.margin];
    costs.wholesaleRate = parts.some(v => v) ? parts.reduce((a: number, v) => a + (v ?? 0), 0) : null;
  }
  const rec = await db.itemRecord.create({ data: { code: g.code, itemCode: item.code, itemName: item.name, month: g.parts.month, year: g.parts.year, serial: g.parts.serial, rate: g.parts.rate, rateCode: g.parts.rateCode, mrp: mrp === '' ? null : mrp, design: design || null, fabricType: fabricType || null, device: b.data.device, createdBy: s.uid, keyVer: await getRateKeyVer(), branch: await branchForNew(), ...costs } });
  await audit(s.uid, 'record.create', { code: rec.code });
  return Response.json(rec, { status: 201 });
});

/** Edit the extra details of a saved code: MRP, design, min stock, unit, remark. The code itself (item, month, year, serial, rate) is never edited. */
export const PATCH = route(async (req: Request) => {
  const s = await requirePermission('record.create');
  const code = new URL(req.url).searchParams.get('code') ?? '';
  const b = await req.json().catch(() => null) as { mrp?: unknown; design?: unknown; fabricType?: unknown; minStock?: unknown; unit?: unknown; remark?: unknown; fabricCost?: unknown; workCost?: unknown; laceCost?: unknown; margin?: unknown } | null;
  const rec = await db.itemRecord.findUnique({ where: { code } });
  if (!rec) return Response.json({ error: 'Unknown code' }, { status: 404 });
  const data: { mrp?: number | null; design?: string | null; fabricType?: string | null; minStock?: number | null; unit?: string | null; remark?: string | null; fabricCost?: number | null; workCost?: number | null; laceCost?: number | null; margin?: number | null; wholesaleRate?: number | null } = {};
  if (b?.mrp !== undefined) { const mrp = parseMrp(b.mrp); if (mrp === null) return Response.json({ error: 'MRP must be a number like 999 or 999.50' }, { status: 422 }); data.mrp = mrp === '' ? null : mrp; }
  if (b?.design !== undefined) { const d = String(b.design).trim(); if (d && !(await db.design.findUnique({ where: { name: d } }))) return Response.json({ error: 'Unknown design.' }, { status: 422 }); data.design = d || null; }
  if (b?.fabricType !== undefined) { const f = String(b.fabricType).trim(); if (f && !(await db.fabric.findUnique({ where: { name: f } }))) return Response.json({ error: 'Unknown fabric.' }, { status: 422 }); data.fabricType = f || null; }
  if (b?.minStock !== undefined) { if (b.minStock === '' || b.minStock === null) data.minStock = null; else { const n = Number(b.minStock); if (!Number.isInteger(n) || n < 0 || n > 100000) return Response.json({ error: 'Min stock must be a whole number.' }, { status: 422 }); data.minStock = n; } }
  if (b?.unit !== undefined) { const u = String(b.unit).trim().slice(0, 20); data.unit = u || null; }
  if (b?.remark !== undefined) { const r = String(b.remark).trim().slice(0, 190); data.remark = r || null; }
  // Owner-only costing: ignored for anyone else, even if sent. Wholesale Rate is always re-auto-calculated when any of the four changes.
  if (s.role === 'OWNER') {
    let costTouched = false;
    for (const [k, v] of [['fabricCost', b?.fabricCost], ['workCost', b?.workCost], ['laceCost', b?.laceCost], ['margin', b?.margin]] as const) {
      if (v === undefined) continue;
      costTouched = true;
      const n = parseMrp(v);
      if (n === null) return Response.json({ error: `${k === 'fabricCost' ? 'Fabric Cost' : k === 'workCost' ? 'Work on Fabric' : k === 'laceCost' ? 'Lace' : 'Margin'} must be a positive amount (up to 2 decimals).` }, { status: 422 });
      data[k] = n === '' ? null : n;
    }
    if (costTouched) {
      const cur = (k: 'fabricCost' | 'workCost' | 'laceCost' | 'margin') => data[k] !== undefined ? data[k] : (rec[k] === null ? null : Number(rec[k]));
      const parts = [cur('fabricCost'), cur('workCost'), cur('laceCost'), cur('margin')];
      data.wholesaleRate = parts.some(v => v) ? parts.reduce((a: number, v) => a + (v ?? 0), 0) : null;
    }
  }
  await db.itemRecord.update({ where: { code }, data });
  await audit(s.uid, data.mrp !== undefined && Object.keys(data).length === 1 ? 'record.mrp' : 'record.update', { code, ...data });
  return Response.json({ ok: true });
});

/** Delete a saved code. Not allowed once it has stock movements (reverse them instead). Moves to the Recycle Bin — restore it from there, or remove it for good (its serial number then stays reserved forever). */
export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('record.delete');
  const code = new URL(req.url).searchParams.get('code') ?? '';
  const rec = await db.itemRecord.findUnique({ where: { code } });
  if (!rec) return Response.json({ error: 'Unknown code' }, { status: 404 });
  if (await db.stockMove.count({ where: { code } })) return Response.json({ error: 'This code has stock history, so it cannot be deleted. Keep it (stock history must stay).' }, { status: 409 });
  await db.itemRecord.update({ where: { code }, data: { deleted: true, deletedAt: new Date(), deletedBy: s.uid } });
  await audit(s.uid, 'record.delete', { code });
  return Response.json({ ok: true });
});
