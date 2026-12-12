import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

const KEY = '__LOGO__'; const MAX = 400 * 1024;
const isPng = (b: Buffer) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isJpg = (b: Buffer) => b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

/** GET – the shop logo (public: the login page shows it too). Without an uploaded logo it goes to the AV Creation logo. */
export const GET = route(async () => {
  const p = await db.itemPhoto.findUnique({ where: { code: KEY } }).catch(() => null);
  if (!p) return new Response(null, { status: 302, headers: { location: '/logo.png', 'cache-control': 'no-cache' } });
  return new Response(new Uint8Array(p.data), { headers: { 'content-type': p.mime, 'cache-control': 'public, max-age=30', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } });
});
/** PUT – raw PNG or JPEG body (the browser shrinks it first, max 400 KB). */
export const PUT = route(async (req: Request) => {
  const s = await requirePermission('settings.write');
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length < 100 || buf.length > MAX) return Response.json({ error: 'The logo must be a PNG or JPG under 400 KB.' }, { status: 413 });
  const mime = isPng(buf) ? 'image/png' : isJpg(buf) ? 'image/jpeg' : null;
  if (!mime) return Response.json({ error: 'Only PNG or JPG logos are accepted.' }, { status: 415 });
  await db.itemPhoto.upsert({ where: { code: KEY }, update: { data: buf, size: buf.length, mime, updatedAt: new Date(), uploadedBy: s.uid }, create: { code: KEY, data: buf, size: buf.length, mime, uploadedBy: s.uid } });
  await audit(s.uid, 'logo.set', { size: buf.length });
  return Response.json({ ok: true });
});
/** DELETE – back to the AV Creation logo. */
export const DELETE = route(async () => {
  const s = await requirePermission('settings.write');
  await db.itemPhoto.deleteMany({ where: { code: KEY } });
  await audit(s.uid, 'logo.reset', {});
  return Response.json({ ok: true });
});
