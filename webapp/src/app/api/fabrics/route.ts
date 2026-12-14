import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

export const GET = route(async (req: Request) => {
  await requirePermission('record.read');
  const rows = await db.fabric.findMany({ orderBy: { name: 'asc' } });
  if (new URL(req.url).searchParams.get('detail')) {
    const g = await db.itemRecord.groupBy({ by: ['fabricType'], where: { deleted: false }, _count: { _all: true } }); const n = new Map(g.map(x => [x.fabricType, x._count._all]));
    return Response.json(rows.map(r => ({ name: r.name, active: r.active, codes: n.get(r.name) ?? 0 })));
  }
  return Response.json(rows.filter(r => r.active).map(r => r.name));
});

/** Add a Fabric Type name (extra info on a code, never part of the code itself). */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('record.create');
  const b = await req.json().catch(() => null) as { name?: unknown } | null;
  const name = String(b?.name ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 40) return Response.json({ error: 'Fabric name must be 2 to 40 characters.' }, { status: 422 });
  const hit = (await db.fabric.findMany()).find(d => d.name.toLowerCase() === name.toLowerCase());
  if (hit) return Response.json({ name: hit.name, existed: true });
  await db.fabric.create({ data: { name } });
  await audit(s.uid, 'fabric.create', { name });
  return Response.json({ name }, { status: 201 });
});

/** Change a fabric: rename (saved codes follow) or status. Body: { name, newName?, active? } */
export const PATCH = route(async (req: Request) => {
  const s = await requirePermission('item.manage');
  const b = await req.json().catch(() => null) as { name?: unknown; newName?: unknown; active?: unknown } | null;
  const name = String(b?.name ?? '');
  const f = await db.fabric.findUnique({ where: { name } });
  if (!f) return Response.json({ error: 'Unknown fabric' }, { status: 404 });
  const data: { active?: boolean } = {};
  if (typeof b?.active === 'boolean') data.active = b.active;
  const nn = b?.newName === undefined ? name : String(b.newName).trim().replace(/\s+/g, ' ');
  if (nn.length < 2 || nn.length > 40) return Response.json({ error: 'Fabric name must be 2 to 40 characters.' }, { status: 422 });
  if (nn !== name) {
    const clash = (await db.fabric.findMany()).find(x => x.name !== name && x.name.toLowerCase() === nn.toLowerCase());
    if (clash) return Response.json({ error: `"${clash.name}" already exists.` }, { status: 422 });
    await db.$transaction([db.fabric.create({ data: { name: nn, active: data.active ?? f.active } }), db.itemRecord.updateMany({ where: { fabricType: name }, data: { fabricType: nn } }), db.fabric.delete({ where: { name } })]);
  } else if (Object.keys(data).length) await db.fabric.update({ where: { name }, data });
  await audit(s.uid, 'fabric.update', { from: name, to: nn, ...data });
  return Response.json({ ok: true });
});

/** Delete a fabric that no saved code uses. */
export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('item.manage');
  const name = new URL(req.url).searchParams.get('name') ?? '';
  if (await db.itemRecord.count({ where: { fabricType: name } })) return Response.json({ error: 'Saved codes use this fabric, so it cannot be deleted. Switch it to Inactive instead.' }, { status: 409 });
  const r = await db.fabric.deleteMany({ where: { name } });
  if (!r.count) return Response.json({ error: 'Unknown fabric' }, { status: 404 });
  await audit(s.uid, 'fabric.delete', { name });
  return Response.json({ ok: true });
});
