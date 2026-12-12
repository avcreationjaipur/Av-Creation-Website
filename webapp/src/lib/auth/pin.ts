import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { db } from '../db/prisma';

/** Shop-floor PIN lock (same idea as the original tool): protects the BLACKSMITH chart and, if switched on, the actual rates. Enforced on the server. */
const COOKIE = 'av_unlock';
const key = () => new TextEncoder().encode(process.env.AUTH_SECRET ?? '');

async function read(k: string): Promise<unknown> {
  const r = await db.setting.findUnique({ where: { key: k } });
  if (!r) return undefined; try { return JSON.parse(r.value); } catch { return undefined; }
}
async function write(k: string, v: unknown) { const value = JSON.stringify(v); await db.setting.upsert({ where: { key: k }, update: { value }, create: { key: k, value } }); }

export async function pinConfig() {
  const hideRates = (await read('hideRates')) === true;
  const al = Number(await read('autoLock')); const autoLock = Number.isFinite(al) && al >= 1 && al <= 120 ? Math.floor(al) : 5;
  let hash = await read('pinHash');
  if (typeof hash !== 'string') { hash = await bcrypt.hash('1234', 10); await write('pinHash', hash); } // original default PIN; the app nags until it is changed
  return { hideRates, autoLock, hash: hash as string };
}
export async function verifyPin(pin: string): Promise<boolean> { const c = await pinConfig(); return bcrypt.compare(pin, c.hash); }
export async function isDefaultPin(): Promise<boolean> { const c = await pinConfig(); return bcrypt.compare('1234', c.hash); }
export async function setPin(pin: string) { await write('pinHash', await bcrypt.hash(pin, 10)); }
export async function setPinOptions(o: { hideRates?: boolean; autoLock?: number }) {
  if (o.hideRates !== undefined) await write('hideRates', o.hideRates);
  if (o.autoLock !== undefined) await write('autoLock', o.autoLock);
}

export async function unlock(uid: string, minutes: number): Promise<void> {
  const t = await new SignJWT({ uid }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime(`${minutes}m`).sign(key());
  (await cookies()).set(COOKIE, t, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: minutes * 60 });
}
export async function lock(): Promise<void> { (await cookies()).delete(COOKIE); }
export async function unlockedUntil(uid: string): Promise<number> {
  const t = (await cookies()).get(COOKIE)?.value; if (!t) return 0;
  try { const { payload } = await jwtVerify(t, key()); return payload.uid === uid ? (payload.exp ?? 0) * 1000 : 0; } catch { return 0; }
}
export async function isUnlocked(uid: string): Promise<boolean> { return (await unlockedUntil(uid)) > Date.now(); }
export const RATE_ROLE_CHOICES = ['ADMIN', 'STAFF', 'VIEWER'] as const;
/** Roles allowed to see actual rates. OWNER always can. Default: Owner + Admin only. */
export async function rateRoles(): Promise<string[]> {
  const v = await read('rateRoles'); const list = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && (RATE_ROLE_CHOICES as readonly string[]).includes(x)) : ['ADMIN'];
  return ['OWNER', ...list];
}
export async function setRateRoles(roles: string[]) { await write('rateRoles', roles); }
/** 'ok' = may see; 'role' = this role is not allowed; 'pin' = allowed but PIN needed (hide-rates is on). */
export async function rateAccess(s: { uid: string; role: string }): Promise<'ok' | 'role' | 'pin'> {
  if (!(await rateRoles()).includes(s.role)) return 'role';
  const c = await pinConfig(); return !c.hideRates || (await isUnlocked(s.uid)) ? 'ok' : 'pin';
}
export async function ratesVisible(s: { uid: string; role: string }): Promise<boolean> { return (await rateAccess(s)) === 'ok'; }

/** Per-role screen modes (Owner is never restricted): scanOnly = only the Scan / Decode screen; lastRateOnly = scan shows just the item name and Last Rate. */
async function roleList(k: string): Promise<string[]> {
  const v = await read(k); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && (RATE_ROLE_CHOICES as readonly string[]).includes(x)) : [];
}
export const scanOnlyRoles = () => roleList('scanOnlyRoles');
export const lastRateOnlyRoles = () => roleList('lastRateOnlyRoles');
export async function setRoleList(k: 'scanOnlyRoles' | 'lastRateOnlyRoles', roles: string[]) { await write(k, roles); }
