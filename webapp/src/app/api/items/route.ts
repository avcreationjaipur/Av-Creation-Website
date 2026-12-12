import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { DEFAULT_ITEMS } from '@/lib/core/coding';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

export const GET = route(async () => {
  await requirePermission('record.read');
  const [items, recs] = await Promise.all([db.item.findMany({ orderBy: { name: 'asc' } }), db.itemRecord.groupBy({ by: ['itemCode'], _count: { _all: true } })]);
  const n = new Map(recs.map(r => [r.itemCode, r._count._all]));
  return Response.json(items.map(i => ({ code: i.code, name: i.name, saved: n.get(i.code) ?? 0 })));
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

export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('item.manage');
  const code = new URL(req.url).searchParams.get('code') ?? '';
  if (await db.item.count() <= 1) return Response.json({ error: 'At least one item must remain.' }, { status: 422 });
  const r = await db.item.deleteMany({ where: { code } });
  if (!r.count) return Response.json({ error: 'Unknown item' }, { status: 404 });
  await audit(s.uid, 'item.delete', { code });
  return Response.json({ ok: true });
});
