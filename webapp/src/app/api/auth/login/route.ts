import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db/prisma';
import { createSession } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';
import { lockedForMs, recordFail, clearLockout } from '@/lib/auth/lockout';

const Body = z.object({ loginId: z.string().min(3).max(32), password: z.string().min(1).max(200) });
/** Lockout: 5 wrong tries for the same login + IP, then a wait that doubles each time (15s, 30s, 1m, ... capped at 30m).
 *  Persisted in the database, so it survives a restart/redeploy — not just an in-memory counter for one process. */
export const POST = route(async (req: Request) => {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Invalid input' }, { status: 400 });
  const k = b.data.loginId.toLowerCase() + '|' + (req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '');
  const left = await lockedForMs('login', k);
  if (left > 0) return Response.json({ error: `Too many wrong tries. Please wait ${Math.ceil(left / 1000)} seconds.` }, { status: 429 });
  const u = await db.user.findUnique({ where: { loginId: b.data.loginId } });
  const ok = u && u.active && await bcrypt.compare(b.data.password, u.passwordHash);
  if (!ok || !u) { await recordFail('login', k); await audit(null, 'login.fail', { loginId: b.data.loginId }); return Response.json({ error: 'Wrong mobile number or password' }, { status: 401 }); }
  await clearLockout('login', k);
  await db.user.update({ where: { id: u.id }, data: { lastLoginAt: new Date() } });
  await createSession({ uid: u.id, name: u.name, role: u.role });
  await audit(u.id, 'login.ok');
  return Response.json({ ok: true, name: u.name, role: u.role });
});
