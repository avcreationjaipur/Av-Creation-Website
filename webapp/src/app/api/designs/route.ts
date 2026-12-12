import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

export const GET = route(async (req: Request) => {
  await requirePermission('record.read');
  const rows = await db.design.findMany({ orderBy: { name: 'asc' } });
  if (new URL(req.url).searchParams.get('detail')) {
    const g = await db.itemRecord.groupBy({ by: ['design'], _count: { _all: true } }); const n = new Map(g.map(x => [x.design, x._count._all]));
    return Response.json(rows.map(r => ({ name: r.name, codes: n.get(r.name) ?? 0 })));
  }
  return Response.json(rows.map(r => r.name));
});
/** Add a Design / Type name (extra info on a code, never part of the code itself). */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('record.create');
  const b = await req.json().catch(() => null) as { name?: unknown } | null;
  const name = String(b?.name ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 40) return Response.json({ error: 'Design name must be 2 to 40 characters.' }, { status: 422 });
  const hit = (await db.design.findMany()).find(d => d.name.toLowerCase() === name.toLowerCase());
  if (hit) return Response.json({ name: hit.name, existed: true });
  await db.design.create({ data: { name } });
  await audit(s.uid, 'design.create', { name });
  return Response.json({ name }, { status: 201 });
});

/** Rename a design (saved codes that use it are updated too). Body: { name, newName } */
export const PATCH = route(async (req: Request) => {
  const s = await requirePermission('item.manage');
  const b = await req.json().catch(() => null) as { name?: unknown; newName?: unknown } | null;
  const name = String(b?.name ?? ''), nn = String(b?.newName ?? '').trim().replace(/\s+/g, ' ');
  if (nn.length < 2 || nn.length > 40) return Response.json({ error: 'Design name must be 2 to 40 characters.' }, { status: 422 });
  if (!(await db.design.findUnique({ where: { name } }))) return Response.json({ error: 'Unknown design' }, { status: 404 });
  const clash = (await db.design.findMany()).find(d => d.name !== name && d.name.toLowerCase() === nn.toLowerCase());
  if (clash) return Response.json({ error: `"${clash.name}" already exists.` }, { status: 422 });
  await db.$transaction([db.design.create({ data: { name: nn } }), db.itemRecord.updateMany({ where: { design: name }, data: { design: nn } }), db.design.delete({ where: { name } })]);
  await audit(s.uid, 'design.rename', { from: name, to: nn });
  return Response.json({ ok: true });
});
/** Delete a design that no saved code uses. */
export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('item.manage');
  const name = new URL(req.url).searchParams.get('name') ?? '';
  if (await db.itemRecord.count({ where: { design: name } })) return Response.json({ error: 'Saved codes use this design, so it cannot be deleted. Rename it instead.' }, { status: 409 });
  const r = await db.design.deleteMany({ where: { name } });
  if (!r.count) return Response.json({ error: 'Unknown design' }, { status: 404 });
  await audit(s.uid, 'design.delete', { name });
  return Response.json({ ok: true });
});
