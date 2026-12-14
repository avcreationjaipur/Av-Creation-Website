import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

/**
 * "Add Item": save all the details of a to-be-made barcode WITHOUT generating the code yet (pending / draft).
 * Nothing here is validated the way a real code is (serial clash, rate format, etc.) — that only happens when
 * it is actually turned into a barcode from the Generate screen. A draft can be removed any time before that.
 */

const strip = (r: { fabricCost: string | null; workCost: string | null; laceCost: string | null; margin: string | null }, isOwner: boolean) =>
  isOwner ? r : { ...r, fabricCost: null, workCost: null, laceCost: null, margin: null };

export const GET = route(async () => {
  const s = await requirePermission('record.create');
  const rows = await db.draftItem.findMany({ orderBy: { createdAt: 'desc' } });
  return Response.json(rows.map(r => strip(r, s.role === 'OWNER')));
});

const Body = z.object({
  itemCode: z.string().min(1), itemName: z.string().min(1),
  design: z.string().max(40).optional(), fabricType: z.string().max(40).optional(),
  month: z.string().max(2).optional(), year: z.string().max(4).optional(), serial: z.string().max(10).optional(),
  rate: z.string().max(12).optional(), mrp: z.string().max(12).optional(), qty: z.string().max(10).optional(),
  fabricCost: z.string().max(12).optional(), workCost: z.string().max(12).optional(), laceCost: z.string().max(12).optional(), margin: z.string().max(12).optional(),
});

export const POST = route(async (req: Request) => {
  const s = await requirePermission('record.create');
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Invalid input' }, { status: 400 });
  const isOwner = s.role === 'OWNER';
  const row = await db.draftItem.create({
    data: {
      itemCode: b.data.itemCode, itemName: b.data.itemName, design: b.data.design || null, fabricType: b.data.fabricType || null,
      month: b.data.month || null, year: b.data.year || null, serial: b.data.serial || null, rate: b.data.rate || null, mrp: b.data.mrp || null, qty: b.data.qty || null,
      fabricCost: isOwner ? (b.data.fabricCost || null) : null, workCost: isOwner ? (b.data.workCost || null) : null, laceCost: isOwner ? (b.data.laceCost || null) : null, margin: isOwner ? (b.data.margin || null) : null,
      createdBy: s.uid,
    },
  });
  await audit(s.uid, 'draft.create', { id: row.id, itemCode: row.itemCode });
  return Response.json(strip(row, isOwner), { status: 201 });
});

export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('record.create');
  const id = new URL(req.url).searchParams.get('id') ?? '';
  const row = await db.draftItem.findUnique({ where: { id } });
  if (!row) return Response.json({ error: 'Not found' }, { status: 404 });
  await db.draftItem.delete({ where: { id } });
  await audit(s.uid, 'draft.delete', { id, itemCode: row.itemCode });
  return Response.json({ ok: true });
});
