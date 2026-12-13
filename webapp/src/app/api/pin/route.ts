import { getSession, requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';
import { isDefaultPin, lock, pinConfig, setPin, unlock, unlockedUntil, verifyPin } from '@/lib/auth/pin';
import { lockedForMs, recordFail, clearLockout } from '@/lib/auth/lockout';

/** GET: lock state for the top-bar chip. */
export const GET = route(async () => {
  const s = await getSession(); if (!s) return Response.json({ error: 'Not signed in' }, { status: 401 });
  const c = await pinConfig(); const until = await unlockedUntil(s.uid);
  return Response.json({ unlocked: until > Date.now(), until, hideRates: c.hideRates, autoLock: c.autoLock, defaultPin: await isDefaultPin() });
});
/** POST {pin}: unlock for the auto-lock time. 5 wrong tries, then a wait that doubles each time (persisted, not just in memory). */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('record.read');
  const left = await lockedForMs('pin', s.uid);
  if (left > 0) return Response.json({ error: `Too many wrong tries. Wait ${Math.ceil(left / 1000)} seconds.` }, { status: 429 });
  const b = await req.json().catch(() => null) as { pin?: unknown } | null;
  if (!b || typeof b.pin !== 'string' || !(await verifyPin(b.pin))) {
    await recordFail('pin', s.uid);
    await audit(s.uid, 'pin.fail', {}); return Response.json({ error: 'Wrong PIN, try again.' }, { status: 403 });
  }
  await clearLockout('pin', s.uid); const c = await pinConfig(); await unlock(s.uid, c.autoLock);
  return Response.json({ unlocked: true });
});
/** DELETE: lock now. */
export const DELETE = route(async () => { await requirePermission('record.read'); await lock(); return Response.json({ unlocked: false }); });
/** PUT {old,new}: change the PIN (4-8 digits). */
export const PUT = route(async (req: Request) => {
  const s = await requirePermission('settings.write');
  const b = await req.json().catch(() => null) as { old?: unknown; new?: unknown } | null;
  if (!b || typeof b.old !== 'string' || typeof b.new !== 'string') return Response.json({ error: 'Invalid input' }, { status: 400 });
  if (!(await verifyPin(b.old))) return Response.json({ error: 'Current PIN is wrong.' }, { status: 403 });
  if (!/^\d{4,8}$/.test(b.new)) return Response.json({ error: 'New PIN must be 4 to 8 digits.' }, { status: 422 });
  await setPin(b.new); await audit(s.uid, 'pin.change', {});
  return Response.json({ ok: true });
});
