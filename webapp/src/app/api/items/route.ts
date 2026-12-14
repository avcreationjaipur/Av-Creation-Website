import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { DEFAULT_ITEMS } from '@/lib/core/coding';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';
import { stockTotals, stockOf } from '@/lib/core/helpers';

export const GET = route(async () => {
  await requirePermission('record.read');
  const [items, recs, all, moves] = await Promise.all([db.item.findMany({ where: { deleted: false }, orderBy: { name: 'asc' } }), db.itemRecord.groupBy({ by: ['itemCode'], where: { deleted: false }, _count: { _all: true } }), db.itemRecord.findMany({ where: { deleted: false }, select: { code: true, itemCode: true } }), db.stockMove.findMany({ select: { code: true, type: true, qty: true } })]);
  const n = new Map(recs.map(r => [r.itemCode, r._count._all]));
  const t = stockTotals(moves); const pcs = new Map<string, number>();
  for (const r of all) pcs.set(r.itemCode, (pcs.get(r.itemCode) ?? 0) + stockOf(r.code, t));
  const ph = new Set((await db.itemPhoto.findMany({ where: { code: { startsWith: 'CAT~' } }, select: { code: true } })).map(x => x.code));
  return Response.json(items.map(i => ({ code: i.code, name: i.name, active: i.active, description: i.description ?? '', hasPhoto: ph.has('CAT~' + i.code), saved: n.get(i.code) ?? 0, pieces: pcs.get(i.code) ?? 0, minStock: i.minStock })));
});

const Body = z.object({ name: z.string().trim().max(30), code: z.string().trim() });
export const POST = route(async (req: Request) => {
  const s = await requirePermission('item.manage');
  const url = new URL(req.url);
  if (url.searchParams.get('restore')) { // add missing default items
    let n = 0;
    for (const i of DEFAULT_ITEMS) if (!await db.item.findUnique({ where: { code: i.code } })) { await db.item.create({ data: i }); n++; }
    await audit(s.uid, 'item.restore', { added: n });
    return Response.json({ added: n });
  }
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ errors: ['Invalid input'] }, { status: 400 });
  const name = b.data.name, code = b.data.code.toUpperCase(), errs: string[] = [];
  if (!name) errs.push('Please enter an item name.');
  if (!/^[A-Z]{3}$/.test(code)) errs.push('Item code must be exactly 3 letters (A–Z).');
  if (!errs.length) {
    const used = await db.item.findUnique({ where: { code } }); if (used) errs.push(`Code ${code} is already used by ${used.name}.`);
    const all = await db.item.findMany({ select: { name: true } });
    if (all.some(i => i.name.toLowerCase() === name.toLowerCase())) errs.push(`"${name}" already exists.`);
  }
  if (errs.length) return Response.json({ errors: errs }, { status: 422 });
  await db.item.create({ data: { code, name } });
  await audit(s.uid, 'item.create', { code, name });
  return Response.json({ ok: true }, { status: 201 });
});

/** Delete a category. It moves to the Recycle Bin (Settings is untouched) and can be restored from there, or removed for good. */
export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('item.manage');
  const code = new URL(req.url).searchParams.get('code') ?? '';
  if (await db.item.count({ where: { deleted: false } }) <= 1) return Response.json({ error: 'At least one item must remain.' }, { status: 422 });
  const it = await db.item.findUnique({ where: { code } });
  if (!it) return Response.json({ error: 'Unknown item' }, { status: 404 });
  await db.item.update({ where: { code }, data: { deleted: true, deletedAt: new Date(), deletedBy: s.uid } });
  await audit(s.uid, 'item.delete', { code });
  return Response.json({ ok: true });
});

const Patch = z.object({ code: z.string(), name: z.string().trim().max(30).optional(), minStock: z.coerce.number().int().min(0).max(100000).optional(), description: z.string().trim().max(190).optional(), active: z.boolean().optional() });
/** Change an item's name (its 3-letter code never changes, so barcodes stay valid) or its low-stock level. */
export const PATCH = route(async (req: Request) => {
  const s = await requirePermission('item.manage');
  const b = Patch.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Invalid input' }, { status: 400 });
  const it = await db.item.findUnique({ where: { code: b.data.code.toUpperCase() } });
  if (!it) return Response.json({ error: 'Unknown item' }, { status: 404 });
  const data: { name?: string; minStock?: number; description?: string; active?: boolean } = {};
  if (b.data.name !== undefined) {
    const name = b.data.name; if (!name) return Response.json({ error: 'Item name cannot be empty.' }, { status: 422 });
    const all = await db.item.findMany({ select: { code: true, name: true } });
    if (all.some(i => i.code !== it.code && i.name.toLowerCase() === name.toLowerCase())) return Response.json({ error: `"${name}" already exists.` }, { status: 422 });
    data.name = name;
  }
  if (b.data.minStock !== undefined) data.minStock = b.data.minStock;
  if (b.data.description !== undefined) data.description = b.data.description;
  if (b.data.active !== undefined) data.active = b.data.active;
  await db.$transaction([db.item.update({ where: { code: it.code }, data }), ...(data.name ? [db.itemRecord.updateMany({ where: { itemCode: it.code }, data: { itemName: data.name } })] : [])]);
  await audit(s.uid, 'item.update', { code: it.code, ...data });
  return Response.json({ ok: true });
});
