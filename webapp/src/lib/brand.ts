import { db } from '@/lib/db/prisma';
import { cleanBrand, type Brand } from './theme';

/** Saved company look (falls back to the AV Creation defaults). Server only. */
export async function getBrand(): Promise<Brand> {
  const r = await db.setting.findUnique({ where: { key: 'brand' } }).catch(() => null);
  try { return cleanBrand(r ? JSON.parse(r.value) : null); } catch { return cleanBrand(null); }
}
