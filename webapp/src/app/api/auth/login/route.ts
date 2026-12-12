import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db/prisma';
import { createSession } from '@/lib/auth/session';
import { route } from '@/lib/api';

const Body = z.object({ loginId: z.string().min(3).max(32), password: z.string().min(1).max(200) });
// NOTE: add rate limiting (e.g. per-IP counter table or Upstash) before production – see docs/ARCHITECTURE.md.
export const POST = route(async (req: Request) => {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Invalid input' }, { status: 400 });
  const u = await db.user.findUnique({ where: { loginId: b.data.loginId } });
  const ok = u && u.active && await bcrypt.compare(b.data.password, u.passwordHash);
  if (!ok || !u) { await db.auditLog.create({ data: { action: 'login.fail', detail: { loginId: b.data.loginId } } }); return Response.json({ error: 'Wrong mobile number or password' }, { status: 401 }); }
  await db.user.update({ where: { id: u.id }, data: { lastLoginAt: new Date() } });
  await createSession({ uid: u.id, name: u.name, role: u.role });
  await db.auditLog.create({ data: { userId: u.id, action: 'login.ok' } });
  return Response.json({ ok: true, name: u.name, role: u.role });
});
