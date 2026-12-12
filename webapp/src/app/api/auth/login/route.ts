import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db/prisma';
import { createSession } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

const Body = z.object({ loginId: z.string().min(3).max(32), password: z.string().min(1).max(200) });
/** Lockout: 5 wrong tries for the same login + IP = 15 second wait (in memory; resets on restart, enough for one Node process). */
const fails = new Map<string, { n: number; until: number }>();
export const POST = route(async (req: Request) => {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Invalid input' }, { status: 400 });
  const k = b.data.loginId.toLowerCase() + '|' + (req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '');
  const f = fails.get(k) ?? { n: 0, until: 0 };
  if (Date.now() < f.until) return Response.json({ error: `Too many wrong tries. Please wait ${Math.ceil((f.until - Date.now()) / 1000)} seconds.` }, { status: 429 });
  const u = await db.user.findUnique({ where: { loginId: b.data.loginId } });
  const ok = u && u.active && await bcrypt.compare(b.data.password, u.passwordHash);
  if (!ok || !u) { f.n++; if (f.n >= 5) { f.until = Date.now() + 15000; f.n = 0; } fails.set(k, f); await audit(null, 'login.fail', { loginId: b.data.loginId }); return Response.json({ error: 'Wrong mobile number or password' }, { status: 401 }); }
  fails.delete(k);
  await db.user.update({ where: { id: u.id }, data: { lastLoginAt: new Date() } });
  await createSession({ uid: u.id, name: u.name, role: u.role });
  await audit(u.id, 'login.ok');
  return Response.json({ ok: true, name: u.name, role: u.role });
});
