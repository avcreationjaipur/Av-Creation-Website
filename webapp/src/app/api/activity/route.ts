import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';

/** Activity log: who did what and when (Owner and Admin). Newest first. */
export const GET = route(async (req: Request) => {
  await requirePermission('settings.write');
  const n = Math.min(500, Math.max(1, Number(new URL(req.url).searchParams.get('limit')) || 200));
  const [rows, users] = await Promise.all([db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: n }), db.user.findMany({ select: { id: true, name: true, loginId: true } })]);
  const who = new Map(users.map(u => [u.id, u.name]));
  return Response.json(rows.map(r => ({ id: r.id, action: r.action, detail: r.detail, createdAt: r.createdAt, user: r.userId ? who.get(r.userId) ?? 'Unknown' : '—' })));
});
