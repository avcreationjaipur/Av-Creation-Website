import { stockByLocation } from '@/lib/core/location';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { decodeCode } from '@/lib/core/coding';
import { getRateMap } from '@/lib/rate-key';
import { route } from '@/lib/api';
import { rateAccess } from '@/lib/auth/pin';
import { audit } from '@/lib/audit';

/** Decodes a code and, if it was saved, adds its MRP and current stock. */
export const GET = route(async (req: Request) => {
  const sess = await requirePermission('record.read');
  const items = await db.item.findMany();
  const r = decodeCode(new URL(req.url).searchParams.get('code'), items, await getRateMap());
  if (!r.ok) return Response.json(r);
  const rec = await db.itemRecord.findFirst({ where: { code: r.data.code, deleted: false } });
  // A saved code always shows the rate stored with it, whatever the rate letters are today.
  if (rec) { r.data.rate = rec.rate; r.data.rateCode = rec.rateCode; }
  const photo = rec ? await db.itemPhoto.findUnique({ where: { code: rec.code }, select: { code: true } }) : null;
  let stock = 0; let locs: { name: string; qty: number }[] = [];
  if (rec) {
    const mv = await db.stockMove.findMany({ where: { code: rec.code }, select: { type: true, qty: true, location: true } });
    stock = mv.reduce((n, m) => n + (m.type === 'IN' ? m.qty : -m.qty), 0); locs = stockByLocation(mv);
  }
  if (rec && new URL(req.url).searchParams.get('scan') === '1') await audit(sess.uid, 'scan', { code: rec.code }); // explicit scan / Decode press only, not every keystroke
  const acc = sess.scanner ? 'ok' : await rateAccess(sess); const show = acc === 'ok'; // a scanner role is meant to see the Last Rate
  if (sess.lastRateOnly) return Response.json({ ok: true, lastRateOnly: true, ratesHidden: show ? null : acc, data: { code: r.data.code, itemName: r.data.itemName ?? null, serial: r.data.serial, rate: show ? r.data.rate : null } });
  const isOwner = sess.role === 'OWNER';
  return Response.json({
    ...r, data: { ...r.data, rate: show ? r.data.rate : null }, ratesHidden: acc === 'ok' ? null : acc, saved: !!rec, design: rec?.design ?? null, fabricType: rec?.fabricType ?? null,
    hasPhoto: !!photo, mrp: rec?.mrp == null ? null : Number(rec.mrp), unit: rec?.unit ?? null, stock, locs,
    // Owner-only costing: never sent to anyone else.
    fabricCost: isOwner && rec?.fabricCost != null ? Number(rec.fabricCost) : null,
    workCost: isOwner && rec?.workCost != null ? Number(rec.workCost) : null,
    laceCost: isOwner && rec?.laceCost != null ? Number(rec.laceCost) : null,
    margin: isOwner && rec?.margin != null ? Number(rec.margin) : null,
    wholesaleRate: isOwner && rec?.wholesaleRate != null ? Number(rec.wholesaleRate) : null,
  });
});
