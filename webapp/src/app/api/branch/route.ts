import { z } from 'zod';
import { cookies } from 'next/headers';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { BRANCH_COOKIE, currentBranch } from '@/lib/branch';

/** GET – active branches + the one chosen in this browser (null = All branches). */
export const GET = route(async () => {
  await requirePermission('record.read');
  const locs = await db.location.findMany({ where: { active: true }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }], select: { name: true } });
  return Response.json({ branches: locs.map(l => l.name), current: await currentBranch() });
});
/** POST {branch: name | null} – choose the branch to work in. */
export const POST = route(async (req: Request) => {
  await requirePermission('record.read');
  const b = z.object({ branch: z.string().trim().max(60).nullable() }).safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Invalid input' }, { status: 422 });
  const jar = await cookies();
  if (!b.data.branch) { jar.delete(BRANCH_COOKIE); return Response.json({ ok: true, current: null }); }
  const l = await db.location.findUnique({ where: { name: b.data.branch } });
  if (!l || !l.active) return Response.json({ error: 'Choose an active branch.' }, { status: 422 });
  jar.set(BRANCH_COOKIE, encodeURIComponent(l.name), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 365 * 86400 });
  return Response.json({ ok: true, current: l.name });
});
