import { getSession, requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';
import { isDefaultPin, lock, pinConfig, setPin, unlock, unlockedUntil, verifyPin } from '@/lib/auth/pin';

const fails = new Map<string, { n: number; until: number }>();

/** GET: lock state for the top-bar chip. */
export const GET = route(async () => {
  const s = await getSession(); if (!s) return Response.json({ error: 'Not signed in' }, { status: 401 });
  const c = await pinConfig(); const until = await unlockedUntil(s.uid);
  return Response.json({ unlocked: until > Date.now(), until, hideRates: c.hideRates, autoLock: c.autoLock, defaultPin: await isDefaultPin() });
});
/** POST {pin}: unlock for the auto-lock time. 5 wrong tries = 30 s wait. */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('record.read');
  const f = fails.get(s.uid) ?? { n: 0, until: 0 };
  if (Date.now() < f.until) return Response.json({ error: `Too many wrong tries. Wait ${Math.ceil((f.until - Date.now()) / 1000)} seconds.` }, { status: 429 });
  const b = await req.json().catch(() => null) as { pin?: unknown } | null;
  if (!b || typeof b.pin !== 'string' || !(await verifyPin(b.pin))) {
    f.n++; if (f.n >= 5) { f.until = Date.now() + 30000; f.n = 0; } fails.set(s.uid, f);
    await audit(s.uid, 'pin.fail', {}); return Response.json({ error: 'Wrong PIN, try again.' }, { status: 403 });
  }
  fails.delete(s.uid); const c = await pinConfig(); await unlock(s.uid, c.autoLock);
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
