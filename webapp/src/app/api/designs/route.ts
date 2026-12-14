import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

export const GET = route(async (req: Request) => {
  await requirePermission('record.read');
  const rows = await db.design.findMany({ orderBy: { name: 'asc' } });
  if (new URL(req.url).searchParams.get('detail')) {
    const g = await db.itemRecord.groupBy({ by: ['design'], where: { deleted: false }, _count: { _all: true } }); const n = new Map(g.map(x => [x.design, x._count._all]));
    const ph = new Set((await db.itemPhoto.findMany({ where: { code: { startsWith: 'DES~' } }, select: { code: true } })).map(x => x.code));
    const covers = new Map<string, string>();
    for (const p of await db.galleryPhoto.findMany({ where: { code: { startsWith: 'DES~' } }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], select: { id: true, code: true } })) if (!covers.has(p.code)) covers.set(p.code, p.id);
    return Response.json(rows.map(r => { const code = 'DES~' + r.name.toUpperCase(); const coverId = covers.get(code) ?? null; return { name: r.name, code: r.code ?? '', itemCode: r.itemCode ?? '', active: r.active, hasPhoto: ph.has(code) || !!coverId, coverId, codes: n.get(r.name) ?? 0 }; }));
  }
  const forItem = new URL(req.url).searchParams.get('item');
  return Response.json(rows.filter(r => r.active && (!forItem || !r.itemCode || r.itemCode === forItem)).map(r => r.name));
});
/** Add a Design / Type name (extra info on a code, never part of the code itself). */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('record.create');
  const b = await req.json().catch(() => null) as { name?: unknown; code?: unknown; itemCode?: unknown } | null;
  const name = String(b?.name ?? '').trim().replace(/\s+/g, ' ');
  const dcode = String(b?.code ?? '').trim().toUpperCase(), dItem = String(b?.itemCode ?? '').trim().toUpperCase();
  if (name.length < 2 || name.length > 40) return Response.json({ error: 'Design name must be 2 to 40 characters.' }, { status: 422 });
  const hit = (await db.design.findMany()).find(d => d.name.toLowerCase() === name.toLowerCase());
  if (hit) return Response.json({ name: hit.name, existed: true });
  if (dcode && !/^[A-Z0-9]{2,6}$/.test(dcode)) return Response.json({ error: 'Design code: 2 to 6 letters or digits.' }, { status: 422 });
  if (dcode && (await db.design.findMany()).some(d => (d.code ?? '') === dcode)) return Response.json({ error: `Design code ${dcode} is already used.` }, { status: 422 });
  if (dItem && !(await db.item.findUnique({ where: { code: dItem } }))) return Response.json({ error: 'Unknown category.' }, { status: 422 });
  await db.design.create({ data: { name, code: dcode || null, itemCode: dItem || null } });
  await audit(s.uid, 'design.create', { name, code: dcode, itemCode: dItem });
  return Response.json({ name }, { status: 201 });
});

/** Change a design: rename (saved codes follow), code, category or status. Body: { name, newName?, code?, itemCode?, active? } */
export const PATCH = route(async (req: Request) => {
  const s = await requirePermission('item.manage');
  const b = await req.json().catch(() => null) as { name?: unknown; newName?: unknown; code?: unknown; itemCode?: unknown; active?: unknown } | null;
  const name = String(b?.name ?? '');
  const d = await db.design.findUnique({ where: { name } });
  if (!d) return Response.json({ error: 'Unknown design' }, { status: 404 });
  const data: { code?: string | null; itemCode?: string | null; active?: boolean } = {};
  if (b?.code !== undefined) { const c = String(b.code).trim().toUpperCase(); if (c && !/^[A-Z0-9]{2,6}$/.test(c)) return Response.json({ error: 'Design code: 2 to 6 letters or digits.' }, { status: 422 }); if (c && (await db.design.findMany()).some(x => x.name !== name && (x.code ?? '') === c)) return Response.json({ error: `Design code ${c} is already used.` }, { status: 422 }); data.code = c || null; }
  if (b?.itemCode !== undefined) { const c = String(b.itemCode).trim().toUpperCase(); if (c && !(await db.item.findUnique({ where: { code: c } }))) return Response.json({ error: 'Unknown category.' }, { status: 422 }); data.itemCode = c || null; }
  if (typeof b?.active === 'boolean') data.active = b.active;
  const nn = b?.newName === undefined ? name : String(b.newName).trim().replace(/\s+/g, ' ');
  if (nn.length < 2 || nn.length > 40) return Response.json({ error: 'Design name must be 2 to 40 characters.' }, { status: 422 });
  if (nn !== name) {
    const clash = (await db.design.findMany()).find(x => x.name !== name && x.name.toLowerCase() === nn.toLowerCase());
    if (clash) return Response.json({ error: `"${clash.name}" already exists.` }, { status: 422 });
    await db.$transaction([db.design.create({ data: { name: nn, code: data.code ?? d.code, itemCode: data.itemCode ?? d.itemCode, active: data.active ?? d.active } }), db.itemRecord.updateMany({ where: { design: name }, data: { design: nn } }), db.itemPhoto.updateMany({ where: { code: 'DES~' + name.toUpperCase() }, data: { code: 'DES~' + nn.toUpperCase() } }), db.galleryPhoto.updateMany({ where: { code: 'DES~' + name.toUpperCase() }, data: { code: 'DES~' + nn.toUpperCase() } }), db.design.delete({ where: { name } })]);
  } else if (Object.keys(data).length) await db.design.update({ where: { name }, data });
  await audit(s.uid, 'design.update', { from: name, to: nn, ...data });
  return Response.json({ ok: true });
});
/** Delete a design that no saved code uses. */
export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('item.manage');
  const name = new URL(req.url).searchParams.get('name') ?? '';
  if (await db.itemRecord.count({ where: { design: name } })) return Response.json({ error: 'Saved codes use this design, so it cannot be deleted. Rename it instead.' }, { status: 409 });
  const r = await db.design.deleteMany({ where: { name } });
  if (!r.count) return Response.json({ error: 'Unknown design' }, { status: 404 });
  await db.galleryPhoto.deleteMany({ where: { code: 'DES~' + name.toUpperCase() } });
  await audit(s.uid, 'design.delete', { name });
  return Response.json({ ok: true });
});
