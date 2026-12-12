import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { decodeCode } from '@/lib/core/coding';
import { route } from '@/lib/api';
import { rateAccess } from '@/lib/auth/pin';
import { audit } from '@/lib/audit';

/** Decodes a code and, if it was saved, adds its MRP and current stock. */
export const GET = route(async (req: Request) => {
  const sess = await requirePermission('record.read');
  const items = await db.item.findMany();
  const r = decodeCode(new URL(req.url).searchParams.get('code'), items);
  if (!r.ok) return Response.json(r);
  const rec = await db.itemRecord.findUnique({ where: { code: r.data.code } });
  const photo = rec ? await db.itemPhoto.findUnique({ where: { code: rec.code }, select: { code: true } }) : null;
  let stock = 0;
  if (rec) {
    const [i, o] = await Promise.all([
      db.stockMove.aggregate({ where: { code: rec.code, type: 'IN' }, _sum: { qty: true } }),
      db.stockMove.aggregate({ where: { code: rec.code, type: 'OUT' }, _sum: { qty: true } }),
    ]);
    stock = (i._sum.qty ?? 0) - (o._sum.qty ?? 0);
  }
  if (rec && new URL(req.url).searchParams.get('scan') === '1') await audit(sess.uid, 'scan', { code: rec.code }); // explicit scan / Decode press only, not every keystroke
  const acc = await rateAccess(sess); const show = acc === 'ok';
  if (sess.lastRateOnly) return Response.json({ ok: true, lastRateOnly: true, ratesHidden: show ? null : acc, data: { code: r.data.code, itemName: r.data.itemName ?? null, rate: show ? r.data.rate : null } });
  return Response.json({ ...r, data: { ...r.data, rate: show ? r.data.rate : null }, ratesHidden: acc === 'ok' ? null : acc, saved: !!rec, design: rec?.design ?? null, hasPhoto: !!photo, mrp: rec?.mrp == null ? null : Number(rec.mrp), stock });
});
