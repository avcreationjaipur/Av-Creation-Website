import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { can } from '@/lib/auth/roles';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

/** Called after labels are sent to the printer: adds 1 to the print count of each code and logs the print. */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('record.read');
  const b = await req.json().catch(() => null) as { codes?: unknown } | null;
  const codes = Array.isArray(b?.codes) ? [...new Set(b!.codes.filter((c): c is string => typeof c === 'string').map(c => c.toUpperCase()))].slice(0, 2000) : [];
  if (!codes.length) return Response.json({ error: 'No codes' }, { status: 400 });
  const r = await db.itemRecord.updateMany({ where: { code: { in: codes } }, data: { printCount: { increment: 1 } } });
  await audit(s.uid, 'label.print', { count: codes.length, codes: codes.slice(0, 12) });
  return Response.json({ updated: r.count });
});

/** Print history (latest 200). Owner / Admin see everyone's prints, other users only their own. */
export const GET = route(async () => {
  const s = await requirePermission('record.read');
  const all = can(s.role, 'settings.write');
  const [rows, users] = await Promise.all([db.auditLog.findMany({ where: { action: 'label.print', ...(all ? {} : { userId: s.uid }) }, orderBy: { createdAt: 'desc' }, take: 200 }), db.user.findMany({ select: { id: true, name: true } })]);
  const who = new Map(users.map(u => [u.id, u.name]));
  return Response.json(rows.map(r => { let d: { count?: number; codes?: string[] } = {}; try { d = JSON.parse(String(r.detail ?? '{}')); } catch { /* none */ } return { id: r.id, at: r.createdAt, user: r.userId ? who.get(r.userId) ?? '' : '', count: d.count ?? 0, codes: d.codes ?? [] }; }));
});
