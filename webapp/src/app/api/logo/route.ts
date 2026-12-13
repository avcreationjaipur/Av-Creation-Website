import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

/** ?kind=banner = the dashboard banner picture; otherwise the shop logo. */
const kindOf = (req: Request) => (new URL(req.url).searchParams.get('kind') === 'banner' ? { key: '__BANNER__', max: 900 * 1024, what: 'banner' } : { key: '__LOGO__', max: 400 * 1024, what: 'logo' });
const isPng = (b: Buffer) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isJpg = (b: Buffer) => b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

/** GET – the shop logo (public: the login page shows it too). Without an uploaded logo it goes to the AV Creation logo. */
export const GET = route(async (req: Request) => {
  const k = kindOf(req);
  const p = await db.itemPhoto.findUnique({ where: { code: k.key } }).catch(() => null);
  if (!p) return k.what === 'banner' ? new Response(null, { status: 404 }) : new Response(null, { status: 302, headers: { location: '/logo.png', 'cache-control': 'no-cache' } });
  return new Response(new Uint8Array(p.data), { headers: { 'content-type': p.mime, 'cache-control': 'public, max-age=30', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } });
});
/** PUT – raw PNG or JPEG body (the browser shrinks it first, max 400 KB). */
export const PUT = route(async (req: Request) => {
  const s = await requirePermission('settings.write'); const k = kindOf(req);
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length < 100 || buf.length > k.max) return Response.json({ error: `The ${k.what} must be a PNG or JPG under ${k.max / 1024} KB.` }, { status: 413 });
  const mime = isPng(buf) ? 'image/png' : isJpg(buf) ? 'image/jpeg' : null;
  if (!mime) return Response.json({ error: 'Only PNG or JPG pictures are accepted.' }, { status: 415 });
  await db.itemPhoto.upsert({ where: { code: k.key }, update: { data: buf, size: buf.length, mime, updatedAt: new Date(), uploadedBy: s.uid }, create: { code: k.key, data: buf, size: buf.length, mime, uploadedBy: s.uid } });
  await audit(s.uid, k.what + '.set', { size: buf.length });
  return Response.json({ ok: true });
});
/** DELETE – back to the AV Creation logo. */
export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('settings.write'); const k = kindOf(req);
  await db.itemPhoto.deleteMany({ where: { code: k.key } });
  await audit(s.uid, k.what + '.reset', {});
  return Response.json({ ok: true });
});
