import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';

/** Called after labels are sent to the printer: adds 1 to the print count of each code. */
export const POST = route(async (req: Request) => {
  await requirePermission('record.read');
  const b = await req.json().catch(() => null) as { codes?: unknown } | null;
  const codes = Array.isArray(b?.codes) ? [...new Set(b!.codes.filter((c): c is string => typeof c === 'string').map(c => c.toUpperCase()))].slice(0, 2000) : [];
  if (!codes.length) return Response.json({ error: 'No codes' }, { status: 400 });
  const r = await db.itemRecord.updateMany({ where: { code: { in: codes } }, data: { printCount: { increment: 1 } } });
  return Response.json({ updated: r.count });
});
