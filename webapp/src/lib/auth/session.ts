import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import type { Role, Permission } from './roles';
import { can } from './roles';
import { db } from '../db/prisma';

export interface Session { uid: string; name: string; role: Role }
const COOKIE = 'av_session';
const key = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error('AUTH_SECRET must be set (32+ chars).');
  return new TextEncoder().encode(s);
};

export async function createSession(s: Session): Promise<void> {
  const token = await new SignJWT({ ...s }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('12h').sign(key());
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 12 * 3600 });
}
export async function destroySession(): Promise<void> { (await cookies()).delete(COOKIE); }
export async function getSession(): Promise<Session | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, key());
    // Always trust the database for role / active, so a deactivated user or a role change takes effect at once.
    const u = await db.user.findUnique({ where: { id: String(payload.uid) }, select: { id: true, name: true, role: true, active: true } });
    if (!u || !u.active) return null;
    return { uid: u.id, name: u.name, role: u.role as Role };
  } catch { return null; }
}
/** For API routes: returns the session or throws a Response (401/403). */
export async function requirePermission(p: Permission): Promise<Session> {
  const s = await getSession();
  if (!s) throw new Response(JSON.stringify({ error: 'Not signed in' }), { status: 401 });
  if (!can(s.role, p)) throw new Response(JSON.stringify({ error: 'Not allowed' }), { status: 403 });
  return s;
}
