import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';
import { MAIN_STORE, locName } from '@/lib/core/location';

/** Stock locations / stores. The default "Main Store" can be neither renamed, switched off nor deleted. */
export const GET = route(async () => {
  await requirePermission('stock.read');
  const [locs, moves] = await Promise.all([db.location.findMany({ orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] }), db.stockMove.groupBy({ by: ['location'], _count: { _all: true } })]);
  const used = new Map(moves.map(m => [locName(m.location), m._count._all]));
  return Response.json(locs.map(l => ({ name: l.name, code: l.code, active: l.active, isDefault: l.isDefault, moves: used.get(l.name) ?? 0 })));
});

const Add = z.object({ name: z.string().trim().min(1).max(60), code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,6}$/, 'Code: 1 to 6 letters or digits.') });
export const POST = route(async (req: Request) => {
  const s = await requirePermission('settings.write');
  const b = Add.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: b.error.issues[0]?.message ?? 'Invalid input' }, { status: 422 });
  if (await db.location.findFirst({ where: { OR: [{ name: b.data.name }, { code: b.data.code }] } })) return Response.json({ error: 'A location with that name or code already exists.' }, { status: 409 });
  await db.location.create({ data: { name: b.data.name, code: b.data.code } });
  await audit(s.uid, 'location.create', b.data);
  return Response.json({ ok: true }, { status: 201 });
});

const Patch = z.object({ name: z.string().trim().min(1).max(60).optional(), code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,6}$/).optional(), active: z.boolean().optional() });
export const PATCH = route(async (req: Request) => {
  const s = await requirePermission('settings.write');
  const name = new URL(req.url).searchParams.get('name') ?? '';
  const b = Patch.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Invalid input' }, { status: 422 });
  const l = await db.location.findUnique({ where: { name } });
  if (!l) return Response.json({ error: 'Location not found.' }, { status: 404 });
  if (l.isDefault) return Response.json({ error: `${MAIN_STORE} is the default location and cannot be changed.` }, { status: 403 });
  if (b.data.name && b.data.name !== l.name && await db.location.findUnique({ where: { name: b.data.name } })) return Response.json({ error: 'That name is already used.' }, { status: 409 });
  await db.$transaction(async tx => {
    await tx.location.update({ where: { name }, data: b.data });
    if (b.data.name && b.data.name !== name) await tx.stockMove.updateMany({ where: { location: name }, data: { location: b.data.name } });
  });
  await audit(s.uid, 'location.update', { name, ...b.data });
  return Response.json({ ok: true });
});

export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('settings.write');
  const name = new URL(req.url).searchParams.get('name') ?? '';
  const l = await db.location.findUnique({ where: { name } });
  if (!l) return Response.json({ error: 'Location not found.' }, { status: 404 });
  if (l.isDefault) return Response.json({ error: `${MAIN_STORE} is the default location and cannot be deleted.` }, { status: 403 });
  if (await db.stockMove.count({ where: { location: name } })) return Response.json({ error: 'This location has stock entries, so it cannot be deleted. Switch it off instead.' }, { status: 409 });
  await db.location.delete({ where: { name } });
  await audit(s.uid, 'location.delete', { name });
  return Response.json({ ok: true });
});
