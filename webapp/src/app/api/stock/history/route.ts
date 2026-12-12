import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { currentBranch } from '@/lib/branch';
import { locName } from '@/lib/core/location';

/** Stock movement history with stock before / after each entry. Filters: code, type (IN/OUT), from, to (YYYY-MM-DD, India time). */
export const GET = route(async (req: Request) => {
  await requirePermission('stock.read');
  const q = new URL(req.url).searchParams;
  const code = (q.get('code') ?? '').trim().toUpperCase(), type = q.get('type'), loc = (q.get('location') ?? '').trim();
  const IST = 5.5 * 3600 * 1000, day = (v: string | null, end: boolean) => { if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return undefined; const t = Date.parse(v + 'T00:00:00Z') - IST; return new Date(end ? t + 86400000 : t); };
  const from = day(q.get('from'), false), to = day(q.get('to'), true);
  const take = Math.min(500, Math.max(1, Number(q.get('limit')) || 100));
  const br = await currentBranch();
  const all = await db.stockMove.findMany({ where: code ? { code } : undefined, orderBy: { createdAt: 'asc' } }); // oldest first so running stock can be worked out per code
  const run = new Map<string, number>(); const rows = [];
  for (const m of all) {
    const before = run.get(m.code) ?? 0, after = before + (m.type === 'IN' ? m.qty : -m.qty); run.set(m.code, after);
    if ((type === 'IN' || type === 'OUT') && m.type !== type) continue;
    if ((loc || br) && locName(m.location) !== (loc || br)) continue; // no location asked = the branch chosen in the top bar
    if (from && m.createdAt < from) continue; if (to && m.createdAt >= to) continue;
    rows.push({ id: m.id, code: m.code, type: m.type, qty: m.qty, note: m.note, location: locName(m.location), reverses: m.reverses, createdBy: m.createdBy, createdAt: m.createdAt, before, after });
  }
  rows.reverse(); const page = rows.slice(0, take);
  const [recs, users, done] = await Promise.all([
    db.itemRecord.findMany({ where: { code: { in: [...new Set(page.map(r => r.code))] } }, select: { code: true, itemName: true } }),
    db.user.findMany({ select: { id: true, name: true } }),
    db.stockMove.findMany({ where: { reverses: { in: page.map(r => r.id) } }, select: { reverses: true } }),
  ]);
  const nm = new Map(recs.map(r => [r.code, r.itemName])), un = new Map(users.map(u => [u.id, u.name])), rv = new Set(done.map(d => d.reverses));
  return Response.json({ total: rows.length, rows: page.map(r => ({ ...r, itemName: nm.get(r.code) ?? '', user: r.createdBy ? un.get(r.createdBy) ?? '' : '', reversed: rv.has(r.id) })) });
});
