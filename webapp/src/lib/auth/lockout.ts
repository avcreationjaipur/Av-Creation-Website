import crypto from 'node:crypto';
import { db } from '../db/prisma';

/**
 * Persistent, exponential-backoff lockout for repeated wrong tries (login password, shop-floor PIN).
 * Stored in the Setting table (same key/value store the rest of the app already uses for config),
 * keyed by a one-way hash of "bucket + id" so the raw login id / IP is never written to the DB as-is.
 * Unlike an in-memory Map, this survives a server restart or redeploy, and the wait time grows with
 * repeated failures instead of staying fixed, which makes sustained guessing much slower.
 */
interface FailState { n: number; until: number }

const keyFor = (bucket: string, id: string): string => 'lockout:' + crypto.createHash('sha256').update(bucket + '|' + id).digest('hex').slice(0, 40);

async function read(key: string): Promise<FailState> {
  const r = await db.setting.findUnique({ where: { key } }).catch(() => null);
  if (!r) return { n: 0, until: 0 };
  try { const v = JSON.parse(r.value) as Partial<FailState>; return { n: Number(v.n) || 0, until: Number(v.until) || 0 }; } catch { return { n: 0, until: 0 }; }
}
async function write(key: string, v: FailState): Promise<void> {
  const value = JSON.stringify(v);
  await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
}

/** 5 free tries, then 15s, 30s, 1m, 2m, 4m ... capped at 30 minutes. */
function backoffMs(triesOverLimit: number): number {
  return Math.min(15_000 * 2 ** Math.max(0, triesOverLimit), 30 * 60_000);
}

/** How many ms are left before this bucket+id may try again (0 = not locked). */
export async function lockedForMs(bucket: string, id: string): Promise<number> {
  const s = await read(keyFor(bucket, id));
  return Math.max(0, s.until - Date.now());
}
/** Call after a wrong attempt. Starts/extends the lock once 5 tries are used up. */
export async function recordFail(bucket: string, id: string): Promise<void> {
  const key = keyFor(bucket, id);
  const s = await read(key);
  s.n++;
  if (s.n >= 5) { s.until = Date.now() + backoffMs(s.n - 5); }
  await write(key, s);
}
/** Call after a correct attempt: forgets the failure count for this bucket+id. */
export async function clearLockout(bucket: string, id: string): Promise<void> {
  await db.setting.deleteMany({ where: { key: keyFor(bucket, id) } }).catch(() => {});
}
