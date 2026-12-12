import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';

/** Recent scans of the signed-in user (logged when they scan or press Decode). ?days=1 (today) or 7. */
export const GET = route(async (req: Request) => {
  const s = await requirePermission('record.read');
  const days = Number(new URL(req.url).searchParams.get('days')) === 7 ? 7 : 1;
  const IST = 5.5 * 3600 * 1000, n = Date.now() + IST, since = new Date(n - (n % 86400000) - IST - (days - 1) * 86400000);
  const rows = await db.auditLog.findMany({ where: { action: 'scan', userId: s.uid, createdAt: { gte: since } }, orderBy: { createdAt: 'desc' }, take: 50 });
  const list = rows.map(r => { let d: { code?: string } = {}; try { d = JSON.parse(String(r.detail ?? '{}')); } catch { /* ignore */ } return { id: r.id, at: r.createdAt, code: d.code ?? '' }; }).filter(r => r.code);
  const recs = await db.itemRecord.findMany({ where: { code: { in: [...new Set(list.map(r => r.code))] } }, select: { code: true, itemName: true, mrp: true } });
  const m = new Map(recs.map(r => [r.code, r]));
  return Response.json(list.map(r => ({ ...r, itemName: m.get(r.code)?.itemName ?? '', mrp: m.get(r.code)?.mrp == null ? null : Number(m.get(r.code)!.mrp) })));
});
