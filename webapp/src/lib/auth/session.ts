import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import type { Role, Permission } from './roles';
import { canS } from './roles';
import { headers } from 'next/headers';
import { db } from '../db/prisma';
import { scanOnlyRoles, lastRateOnlyRoles } from './pin';
import { builtinOverride } from './builtin-perms';

export interface Session { uid: string; name: string; role: Role; scanOnly?: boolean; lastRateOnly?: boolean; scanner?: boolean; free?: boolean; perms?: Permission[] | null; roleName?: string | null }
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
    const u = await db.user.findUnique({ where: { id: String(payload.uid) }, select: { id: true, name: true, role: true, active: true, customRole: true } });
    if (!u || !u.active) return null;
    if (u.role === 'OWNER') return { uid: u.id, name: u.name, role: 'OWNER', scanOnly: false, lastRateOnly: false, scanner: false, perms: null, free: false, roleName: u.customRole };
    // the role's screen modes and permissions are read together (one round trip instead of three)
    const [so0, lo0, cr, o] = await Promise.all([scanOnlyRoles(), lastRateOnlyRoles(), u.customRole ? db.customRole.findUnique({ where: { name: u.customRole } }) : null, u.customRole ? null : builtinOverride(u.role)]);
    const so = so0.includes(u.role), lo = so || lo0.includes(u.role);
    let perms: Permission[] | null = null; let free = false;
    if (u.customRole) { if (cr) { try { perms = (JSON.parse(cr.perms) as Permission[]).filter(x => x !== 'user.manage'); } catch { perms = []; } } else perms = ['record.read']; }
    else if (o) { perms = o; free = true; } // Owner ticked this built-in role's permissions
    // A role made with the "scan only" marker: only the Decode screen, with the full product details and its Last Rate.
    const scanner = !!(perms as string[] | null)?.includes('scan.only');
    return { uid: u.id, name: u.name, role: u.role as Role, scanOnly: so || scanner, lastRateOnly: scanner ? false : lo, scanner, perms, free, roleName: u.customRole };
  } catch { return null; }
}
/** For API routes: returns the session or throws a Response (401/403). */
export async function requirePermission(p: Permission): Promise<Session> {
  const s = await getSession();
  if (!s) throw new Response(JSON.stringify({ error: 'Not signed in' }), { status: 401 });
  if (!canS(s, p)) throw new Response(JSON.stringify({ error: 'Not allowed' }), { status: 403 });
  if (s.scanOnly) { // scan-only roles may only read through the scan screen's own endpoints
    const path = (await headers()).get('x-av-path') ?? '';
    const ok = p === 'record.read' && ['/api/decode', '/api/photos', '/api/settings', '/api/scans'].some(a => path === a);
    if (!ok) throw new Response(JSON.stringify({ error: 'Not allowed for your role (scan only).' }), { status: 403 });
  }
  return s;
}
