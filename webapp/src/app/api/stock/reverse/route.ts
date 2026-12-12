import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';
import { locName, stockAtLocation } from '@/lib/core/location';

const Body = z.object({ id: z.string().min(1).max(60), note: z.string().max(100).optional() });

/** Correct a wrong stock entry by adding the opposite entry (the original is never deleted or edited). */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('stock.write');
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Invalid input' }, { status: 400 });
  const res = await db.$transaction(async tx => {
    const m = await tx.stockMove.findUnique({ where: { id: b.data.id } });
    if (!m) return { err: 'Entry not found', status: 404 } as const;
    await tx.$queryRaw`SELECT code FROM ItemRecord WHERE code = ${m.code} FOR UPDATE`;
    if (m.reverses) return { err: 'This is already a reversal entry. Add a normal stock entry instead.', status: 409 } as const;
    if (await tx.stockMove.count({ where: { reverses: m.id } })) return { err: 'This entry was already reversed.', status: 409 } as const;
    if (m.type === 'IN') { // taking back an IN must not push stock below zero
      const have = stockAtLocation(await tx.stockMove.findMany({ where: { code: m.code }, select: { type: true, qty: true, location: true } }), locName(m.location));
      if (m.qty > have) return { err: `Cannot reverse: only ${have} in stock now at ${locName(m.location)}, but this entry added ${m.qty}.`, status: 422 } as const;
    }
    const rev = await tx.stockMove.create({ data: { code: m.code, type: m.type === 'IN' ? 'OUT' : 'IN', qty: m.qty, note: ('Reversal' + (b.data.note ? ': ' + b.data.note : '')).slice(0, 190), reverses: m.id, location: locName(m.location), createdBy: s.uid } });
    return { rev, m } as const;
  });
  if ('err' in res) return Response.json({ error: res.err }, { status: res.status });
  await audit(s.uid, 'stock.reverse', { id: res.m.id, code: res.m.code, type: res.m.type, qty: res.m.qty });
  return Response.json(res.rev, { status: 201 });
});
