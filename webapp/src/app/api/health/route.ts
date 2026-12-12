import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';

/** Real self-checks (Owner/Admin). Nothing here changes data. */
export const GET = route(async () => {
  await requirePermission('settings.write');
  const checks: { name: string; ok: boolean; note: string }[] = [];
  const t = async (name: string, fn: () => Promise<string>) => { const t0 = Date.now(); try { const note = await fn(); checks.push({ name, ok: true, note: `${note} (${Date.now() - t0} ms)` }); } catch (e) { checks.push({ name, ok: false, note: e instanceof Error ? e.message.slice(0, 120) : 'failed' }); } };
  await t('Database connection', async () => { await db.$queryRaw`SELECT 1`; return 'connected'; });
  await t('Items table', async () => `${await db.item.count()} items`);
  await t('Saved codes table', async () => `${await db.itemRecord.count()} codes`);
  await t('Stock entries table', async () => `${await db.stockMove.count()} entries`);
  await t('Default location "Main Store"', async () => { if (!(await db.location.findUnique({ where: { name: 'Main Store' } }))) throw new Error('missing'); return 'present'; });
  await t('Owner account', async () => { const n = await db.user.count({ where: { role: 'OWNER', active: true } }); if (!n) throw new Error('no active Owner'); return `${n} active`; });
  await t('Duplicate codes', async () => { const d = await db.$queryRaw<{ c: bigint }[]>`SELECT COUNT(*) AS c FROM (SELECT itemCode, month, year, serial FROM ItemRecord GROUP BY itemCode, month, year, serial HAVING COUNT(*) > 1) x`; if (Number(d[0]?.c ?? 0)) throw new Error('duplicate serials found'); return 'none'; });
  await t('Stock never negative', async () => { const d = await db.$queryRaw<{ c: bigint }[]>`SELECT COUNT(*) AS c FROM (SELECT code, COALESCE(location,'Main Store') AS loc, SUM(CASE WHEN type='IN' THEN qty ELSE -qty END) AS s FROM StockMove GROUP BY code, loc HAVING s < 0) x`; if (Number(d[0]?.c ?? 0)) throw new Error(`${Number(d[0].c)} code(s) below zero`); return 'all codes ≥ 0'; });
  const secret = (process.env.AUTH_SECRET ?? '').length >= 32; checks.push({ name: 'Login secret configured', ok: secret, note: secret ? 'set' : 'AUTH_SECRET missing or short' });
  return Response.json({ at: new Date().toISOString(), checks });
});
