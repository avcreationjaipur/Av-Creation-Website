import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db/prisma';
import { getSession } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

const Body = z.object({ old: z.string().min(1).max(200), new: z.string().min(8, 'New password must be at least 8 characters.').max(100) });
/** Any signed-in user changes their own password. */
export const PUT = route(async (req: Request) => {
  const s = await getSession(); if (!s) return Response.json({ error: 'Not signed in' }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: b.error.issues[0]?.message ?? 'Invalid input' }, { status: 422 });
  const u = await db.user.findUnique({ where: { id: s.uid } });
  if (!u || !(await bcrypt.compare(b.data.old, u.passwordHash))) return Response.json({ error: 'Current password is wrong.' }, { status: 403 });
  await db.user.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(b.data.new, 12) } });
  await audit(u.id, 'password.change');
  return Response.json({ ok: true });
});
