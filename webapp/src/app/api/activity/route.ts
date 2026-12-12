import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';

/** Activity log: who did what and when (Owner and Admin). Newest first. */
export const GET = route(async (req: Request) => {
  await requirePermission('settings.write');
  const sp = new URL(req.url).searchParams; const n = Math.min(2000, Math.max(1, Number(sp.get('limit')) || 200));
  const IST = 5.5 * 3600 * 1000, day = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(Date.parse(v + 'T00:00:00Z') - IST) : null);
  const f = day(sp.get('from')), t = day(sp.get('to')); const where = f || t ? { createdAt: { ...(f ? { gte: f } : {}), ...(t ? { lt: new Date(t.getTime() + 86400000) } : {}) } } : {};
  const [rows, users] = await Promise.all([db.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, take: n }), db.user.findMany({ select: { id: true, name: true, loginId: true } })]);
  const who = new Map(users.map(u => [u.id, u.name]));
  return Response.json(rows.map(r => ({ id: r.id, action: r.action, detail: r.detail, createdAt: r.createdAt, ip: r.ip, device: r.device, userId: r.userId, user: r.userId ? who.get(r.userId) ?? 'Unknown' : '—' })));
});
