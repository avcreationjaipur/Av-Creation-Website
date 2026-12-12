import { db } from '@/lib/db/prisma';
import { DEFAULT_KEY, mapFromKey, type RateMap } from '@/lib/core/coding';

/** The rate key (digit -> letter) used for NEW codes. Default BLACKSMITH. Saved codes keep the rate/rate code stored with them. */
export async function getRateKey(): Promise<string> {
  const r = await db.setting.findUnique({ where: { key: 'rateKey' } }).catch(() => null);
  if (!r) return DEFAULT_KEY;
  try { const v = JSON.parse(r.value); return mapFromKey(v) ? String(v).toUpperCase() : DEFAULT_KEY; } catch { return DEFAULT_KEY; }
}
export async function getRateMap(): Promise<RateMap> { return mapFromKey(await getRateKey()) as RateMap; }

/** Version number of the letters used for NEW codes now (latest history row). */
export async function getRateKeyVer(): Promise<number> {
  const r = await db.rateKeyHistory.findFirst({ orderBy: { version: 'desc' } }).catch(() => null);
  return r?.version ?? 1;
}
/** Record a change of letters as a new version (kept forever). */
export async function addKeyVersion(letters: string, by: string): Promise<number> {
  const v = (await getRateKeyVer()) + 1;
  await db.rateKeyHistory.create({ data: { version: v, letters, createdBy: by } });
  return v;
}
