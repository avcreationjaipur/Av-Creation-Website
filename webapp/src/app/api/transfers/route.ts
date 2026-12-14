import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';
import { locName, stockAtLocation } from '@/lib/core/location';

/** Branch-to-branch Stock Transfer. Workflow: Create (DRAFT) -> Dispatch (stock leaves the source branch,
 *  shows as in-transit = dispatched - received) -> Receive, full or partial (stock lands at the destination
 *  branch for whatever quantity is actually received) -> Complete (RECEIVED once every item is fully received).
 *  Cancel returns any undelivered quantity to the source branch. */

async function nextTransferNo(): Promise<string> {
  const ym = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 7).replace('-', '');
  for (let i = 0; i < 8; i++) {
    const n = (await db.stockTransfer.count({ where: { transferNo: { startsWith: 'TRF-' + ym } } })) + 1 + i;
    const no = `TRF-${ym}-${String(n).padStart(4, '0')}`;
    if (!(await db.stockTransfer.findUnique({ where: { transferNo: no }, select: { id: true } }))) return no;
  }
  return `TRF-${ym}-${Date.now()}`;
}
const pendingOf = (it: { qty: number; receivedQty: number }) => it.qty - it.receivedQty;
function statusOf(items: { qty: number; receivedQty: number }[]): 'DISPATCHED' | 'PARTIAL' | 'RECEIVED' {
  const pend = items.reduce((a, i) => a + pendingOf(i), 0);
  if (pend <= 0) return 'RECEIVED';
  return items.some(i => i.receivedQty > 0) ? 'PARTIAL' : 'DISPATCHED';
}

export const GET = route(async (req: Request) => {
  await requirePermission('stock.read');
  const id = new URL(req.url).searchParams.get('id');
  if (id) {
    const t = await db.stockTransfer.findUnique({ where: { id }, include: { items: true } });
    if (!t) return Response.json({ error: 'Unknown transfer' }, { status: 404 });
    return Response.json(t);
  }
  const rows = await db.stockTransfer.findMany({ orderBy: { createdAt: 'desc' }, take: 300, include: { items: true } });
  return Response.json(rows);
});

const ItemIn = z.object({ code: z.string().min(1), qty: z.coerce.number().int().positive().max(1_000_000) });
const Body = z.object({
  fromLocation: z.string().trim().min(1), toLocation: z.string().trim().min(1),
  refNo: z.string().trim().max(60).optional(), remarks: z.string().trim().max(255).optional(),
  transportName: z.string().trim().max(120).optional(), vehicleNo: z.string().trim().max(40).optional(),
  dispatchedBy: z.string().trim().max(120).optional(),
  items: z.array(ItemIn).min(1).max(200),
  dispatch: z.boolean().optional(),
});

/** Create a transfer (DRAFT). Pass dispatch:true to dispatch it in the same step (the normal case: stock leaves now). */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('stock.write');
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Please fill in the transfer details and at least one item.' }, { status: 422 });
  const from = locName(b.data.fromLocation), to = locName(b.data.toLocation);
  if (from === to) return Response.json({ error: 'Source and destination branch must be different.' }, { status: 422 });
  const [fromLoc, toLoc] = await Promise.all([db.location.findUnique({ where: { name: from } }), db.location.findUnique({ where: { name: to } })]);
  if (!fromLoc || !fromLoc.active) return Response.json({ error: `Unknown / inactive source branch: ${from}` }, { status: 422 });
  if (!toLoc || !toLoc.active) return Response.json({ error: `Unknown / inactive destination branch: ${to}` }, { status: 422 });
  const codes = [...new Set(b.data.items.map(i => i.code.toUpperCase()))];
  const recs = await db.itemRecord.findMany({ where: { code: { in: codes }, deleted: false }, select: { code: true, itemName: true } });
  const nameOf = new Map(recs.map(r => [r.code, r.itemName]));
  const missing = codes.filter(c => !nameOf.has(c));
  if (missing.length) return Response.json({ error: `Unknown code(s): ${missing.join(', ')}` }, { status: 422 });

  const res = await db.$transaction(async tx => {
    if (b.data.dispatch) {
      for (const it of b.data.items) {
        const code = it.code.toUpperCase();
        const have = stockAtLocation(await tx.stockMove.findMany({ where: { code }, select: { type: true, qty: true, location: true } }), from);
        if (it.qty > have) return { err: `Not enough stock of ${code} at ${from}: only ${have} available, you tried to transfer ${it.qty}.`, status: 422 } as const;
      }
    }
    const transferNo = await nextTransferNo();
    const t = await tx.stockTransfer.create({ data: {
      transferNo, fromLocation: from, toLocation: to, status: b.data.dispatch ? 'DISPATCHED' : 'DRAFT',
      refNo: b.data.refNo || null, remarks: b.data.remarks || null, transportName: b.data.transportName || null, vehicleNo: b.data.vehicleNo || null,
      dispatchedBy: b.data.dispatch ? (b.data.dispatchedBy || s.name) : null, dispatchedAt: b.data.dispatch ? new Date() : null, createdBy: s.uid,
      items: { create: b.data.items.map(i => ({ code: i.code.toUpperCase(), itemName: nameOf.get(i.code.toUpperCase()) ?? i.code, qty: i.qty })) },
    }, include: { items: true } });
    if (b.data.dispatch) for (const it of t.items) await tx.stockMove.create({ data: { code: it.code, type: 'OUT', qty: it.qty, location: from, note: `Transfer ${transferNo} dispatched to ${to}`, createdBy: s.uid } });
    return { t } as const;
  });
  if ('err' in res) return Response.json({ error: res.err }, { status: res.status });
  await audit(s.uid, b.data.dispatch ? 'transfer.dispatch' : 'transfer.create', { id: res.t.id, transferNo: res.t.transferNo, from, to, items: b.data.items.length });
  return Response.json(res.t, { status: 201 });
});

const Action = z.object({
  action: z.enum(['dispatch', 'receive', 'cancel']),
  dispatchedBy: z.string().trim().max(120).optional(),
  receivedBy: z.string().trim().max(120).optional(),
  items: z.array(z.object({ id: z.string(), qty: z.coerce.number().int().min(0).max(1_000_000) })).optional(),
});

/** ?id= – dispatch a DRAFT transfer, receive (full or partial), or cancel (returns any undelivered qty to source). */
export const PATCH = route(async (req: Request) => {
  const s = await requirePermission('stock.write');
  const id = new URL(req.url).searchParams.get('id') ?? '';
  const b = Action.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Invalid request.' }, { status: 400 });

  const res = await db.$transaction(async tx => {
    const t = await tx.stockTransfer.findUnique({ where: { id }, include: { items: true } });
    if (!t) return { err: 'Unknown transfer', status: 404 } as const;

    if (b.data.action === 'dispatch') {
      if (t.status !== 'DRAFT') return { err: 'Only a draft transfer can be dispatched.', status: 409 } as const;
      for (const it of t.items) {
        const have = stockAtLocation(await tx.stockMove.findMany({ where: { code: it.code }, select: { type: true, qty: true, location: true } }), t.fromLocation);
        if (it.qty > have) return { err: `Not enough stock of ${it.code} at ${t.fromLocation}: only ${have} available.`, status: 422 } as const;
      }
      for (const it of t.items) await tx.stockMove.create({ data: { code: it.code, type: 'OUT', qty: it.qty, location: t.fromLocation, note: `Transfer ${t.transferNo} dispatched to ${t.toLocation}`, createdBy: s.uid } });
      const up = await tx.stockTransfer.update({ where: { id }, data: { status: 'DISPATCHED', dispatchedAt: new Date(), dispatchedBy: b.data.dispatchedBy || s.name }, include: { items: true } });
      return { t: up } as const;
    }

    if (b.data.action === 'receive') {
      if (t.status !== 'DISPATCHED' && t.status !== 'PARTIAL') return { err: 'This transfer is not awaiting receipt.', status: 409 } as const;
      const by = new Map((b.data.items ?? []).map(i => [i.id, i.qty]));
      for (const it of t.items) {
        const want = by.get(it.id); if (want === undefined) continue;
        const pend = pendingOf(it);
        if (want > pend) return { err: `${it.code}: cannot receive ${want}, only ${pend} pending.`, status: 422 } as const;
        if (want <= 0) continue;
        await tx.stockMove.create({ data: { code: it.code, type: 'IN', qty: want, location: t.toLocation, note: `Transfer ${t.transferNo} received from ${t.fromLocation}`, createdBy: s.uid } });
        await tx.stockTransferItem.update({ where: { id: it.id }, data: { receivedQty: { increment: want } } });
      }
      const items = await tx.stockTransferItem.findMany({ where: { transferId: id } });
      const status = statusOf(items);
      const up = await tx.stockTransfer.update({ where: { id }, data: { status, receivedBy: b.data.receivedBy || s.name, receivedAt: status === 'RECEIVED' ? new Date() : t.receivedAt }, include: { items: true } });
      return { t: up } as const;
    }

    // cancel
    if (t.status === 'RECEIVED' || t.status === 'CANCELLED') return { err: 'This transfer can no longer be cancelled.', status: 409 } as const;
    if (t.status !== 'DRAFT') for (const it of t.items) { const pend = pendingOf(it); if (pend > 0) await tx.stockMove.create({ data: { code: it.code, type: 'IN', qty: pend, location: t.fromLocation, note: `Transfer ${t.transferNo} cancelled – returned to ${t.fromLocation}`, createdBy: s.uid } }); }
    const up = await tx.stockTransfer.update({ where: { id }, data: { status: 'CANCELLED', cancelledAt: new Date(), cancelledBy: s.name }, include: { items: true } });
    return { t: up } as const;
  });
  if ('err' in res) return Response.json({ error: res.err }, { status: res.status });
  await audit(s.uid, 'transfer.' + b.data.action, { id, transferNo: res.t.transferNo, status: res.t.status });
  return Response.json(res.t);
});
