import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

/** Multiple images per Category ('CAT~<code>') / Design ('DES~<NAME>') – unlike /api/photos, which holds one photo per saved barcode item. */
const MAX = 400 * 1024;
const okCode = (k: string) => k.startsWith('CAT~') || k.startsWith('DES~');

/** GET ?code= – list of this code's images (id + size + date, no bytes). GET ?id= – one image's JPEG bytes. */
export const GET = route(async (req: Request) => {
  await requirePermission('record.read');
  const u = new URL(req.url); const id = u.searchParams.get('id'); const code = (u.searchParams.get('code') ?? '').toUpperCase();
  if (id) {
    const p = await db.galleryPhoto.findUnique({ where: { id } });
    if (!p) return Response.json({ error: 'No photo' }, { status: 404 });
    return new Response(new Uint8Array(p.data), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=300', 'x-content-type-options': 'nosniff' } });
  }
  if (!okCode(code)) return Response.json({ error: 'Unknown code' }, { status: 404 });
  const rows = await db.galleryPhoto.findMany({ where: { code }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], select: { id: true, size: true, createdAt: true } });
  return Response.json(rows);
});

/** POST ?code= – raw JPEG body (browser resizes first, max 400 KB). Adds a new image; does not replace existing ones. */
export const POST = route(async (req: Request) => {
  const code = (new URL(req.url).searchParams.get('code') ?? '').toUpperCase();
  if (!okCode(code)) return Response.json({ error: 'Unknown code' }, { status: 404 });
  const s = await requirePermission('item.manage');
  if (code.startsWith('CAT~')) { if (!(await db.item.findUnique({ where: { code: code.slice(4) }, select: { code: true } }))) return Response.json({ error: 'Unknown category' }, { status: 404 }); }
  else if (!(await db.design.findMany()).some(d => 'DES~' + d.name.toUpperCase() === code)) return Response.json({ error: 'Unknown design' }, { status: 404 });
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length < 100 || buf.length > MAX) return Response.json({ error: 'Photo must be a JPEG under 400 KB.' }, { status: 413 });
  if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return Response.json({ error: 'Only JPEG photos are accepted.' }, { status: 415 });
  const count = await db.galleryPhoto.count({ where: { code } });
  if (count >= 12) return Response.json({ error: 'Up to 12 images per design/category.' }, { status: 422 });
  const row = await db.galleryPhoto.create({ data: { code, data: buf, size: buf.length, sortOrder: count, uploadedBy: s.uid } });
  await audit(s.uid, 'gallery.add', { code, id: row.id, size: buf.length });
  return Response.json({ id: row.id });
});

/** PUT ?id= – raw JPEG body, replaces that one image's bytes in place. */
export const PUT = route(async (req: Request) => {
  const id = new URL(req.url).searchParams.get('id') ?? '';
  const s = await requirePermission('item.manage');
  const existing = await db.galleryPhoto.findUnique({ where: { id } });
  if (!existing) return Response.json({ error: 'Unknown photo' }, { status: 404 });
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length < 100 || buf.length > MAX) return Response.json({ error: 'Photo must be a JPEG under 400 KB.' }, { status: 413 });
  if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return Response.json({ error: 'Only JPEG photos are accepted.' }, { status: 415 });
  await db.galleryPhoto.update({ where: { id }, data: { data: buf, size: buf.length, uploadedBy: s.uid } });
  await audit(s.uid, 'gallery.replace', { id, size: buf.length });
  return Response.json({ ok: true });
});

/** DELETE ?id= */
export const DELETE = route(async (req: Request) => {
  const id = new URL(req.url).searchParams.get('id') ?? '';
  const s = await requirePermission('item.manage');
  await db.galleryPhoto.deleteMany({ where: { id } });
  await audit(s.uid, 'gallery.delete', { id });
  return Response.json({ ok: true });
});
