import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

const MAX = 400 * 1024;
const isExtra = (k: string) => k.startsWith('CAT~') || k.startsWith('DES~');
const isXfr = (k: string) => k.startsWith('XFR~');
const codeOf = (req: Request) => (new URL(req.url).searchParams.get('code') ?? '').toUpperCase();
const reserved = (k: string) => k.startsWith('__'); // __LOGO__ is managed only by /api/logo

/** GET ?code= – the photo (JPEG). */
export const GET = route(async (req: Request) => {
  await requirePermission('record.read');
  if (reserved(codeOf(req))) return Response.json({ error: 'No photo' }, { status: 404 });
  const p = await db.itemPhoto.findUnique({ where: { code: codeOf(req) } });
  if (!p) return Response.json({ error: 'No photo' }, { status: 404 });
  return new Response(new Uint8Array(p.data), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=60', 'x-content-type-options': 'nosniff' } });
});
/** PUT ?code= – raw JPEG body (the browser resizes it first, max 400 KB). */
export const PUT = route(async (req: Request) => {
  const code = codeOf(req);
  if (reserved(code)) return Response.json({ error: 'Unknown code' }, { status: 404 });
  const s = await requirePermission(isExtra(code) ? 'item.manage' : isXfr(code) ? 'stock.write' : 'record.create');
  if (code.startsWith('CAT~')) { if (!(await db.item.findUnique({ where: { code: code.slice(4) }, select: { code: true } }))) return Response.json({ error: 'Unknown category' }, { status: 404 }); }
  else if (code.startsWith('DES~')) { if (!(await db.design.findMany()).some(d => 'DES~' + d.name.toUpperCase() === code)) return Response.json({ error: 'Unknown design' }, { status: 404 }); }
  else if (isXfr(code)) { if (!(await db.stockTransfer.findUnique({ where: { transferNo: code.slice(4) }, select: { id: true } }))) return Response.json({ error: 'Unknown transfer' }, { status: 404 }); }
  else if (!(await db.itemRecord.findUnique({ where: { code }, select: { code: true } }))) return Response.json({ error: 'Unknown code' }, { status: 404 });
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length < 100 || buf.length > MAX) return Response.json({ error: 'Photo must be a JPEG under 400 KB.' }, { status: 413 });
  if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return Response.json({ error: 'Only JPEG photos are accepted.' }, { status: 415 });
  await db.itemPhoto.upsert({ where: { code }, update: { data: buf, size: buf.length, mime: 'image/jpeg', updatedAt: new Date(), uploadedBy: s.uid }, create: { code, data: buf, size: buf.length, mime: 'image/jpeg', uploadedBy: s.uid } });
  await audit(s.uid, 'photo.set', { code, size: buf.length });
  return Response.json({ ok: true });
});
/** DELETE ?code= */
export const DELETE = route(async (req: Request) => {
  const code = codeOf(req);
  if (reserved(code)) return Response.json({ error: 'Unknown code' }, { status: 404 });
  const s = await requirePermission(isExtra(code) ? 'item.manage' : isXfr(code) ? 'stock.write' : 'record.delete');
  await db.itemPhoto.deleteMany({ where: { code } });
  await audit(s.uid, 'photo.delete', { code });
  return Response.json({ ok: true });
});
