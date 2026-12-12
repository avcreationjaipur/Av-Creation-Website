import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { rateAccess } from '@/lib/auth/pin';

/** Every rate-letter set ever used + how many saved codes were made with each. Shown only after the PIN is entered. */
export const GET = route(async () => {
  const s = await requirePermission('record.read');
  if ((await rateAccess(s)) !== 'ok') return Response.json({ error: 'Enter your PIN to see the rate letters.' }, { status: 403 });
  const [vers, groups] = await Promise.all([db.rateKeyHistory.findMany({ orderBy: { version: 'desc' } }), db.itemRecord.groupBy({ by: ['keyVer'], _count: { _all: true } })]);
  const n = new Map<number, number>(); for (const g of groups) n.set(g.keyVer ?? 1, (n.get(g.keyVer ?? 1) ?? 0) + g._count._all);
  const users = await db.user.findMany({ where: { id: { in: vers.map(v => v.createdBy).filter((x): x is string => !!x) } }, select: { id: true, name: true } });
  const nm = new Map(users.map(u => [u.id, u.name]));
  return Response.json({ versions: vers.map((v, i) => ({ version: v.version, letters: v.letters, createdAt: v.createdAt, by: v.createdBy ? nm.get(v.createdBy) ?? null : null, codes: n.get(v.version) ?? 0, current: i === 0 })) });
});
