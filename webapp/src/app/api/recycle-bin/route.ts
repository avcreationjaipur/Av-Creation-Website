import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { canS } from '@/lib/auth/roles';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

/** Recycle Bin: deleted items (categories) and deleted barcodes/records sit here until restored or permanently removed. */
export const GET = route(async () => {
  const s = await requirePermission('record.read');
  const [records, items] = await Promise.all([
    canS(s, 'record.delete') ? db.itemRecord.findMany({ where: { deleted: true }, orderBy: { deletedAt: 'desc' } }) : [],
    canS(s, 'item.manage') ? db.item.findMany({ where: { deleted: true }, orderBy: { deletedAt: 'desc' } }) : [],
  ]);
  return Response.json({
    records: records.map(r => ({ ...r, mrp: r.mrp === null ? null : Number(r.mrp) })),
    items,
    canRestoreRecords: canS(s, 'record.delete'), canRestoreItems: canS(s, 'item.manage'),
  });
});

type Body = { kind: 'item' | 'record'; code: string };

/** Restore one deleted item or record back to normal use. */
export const POST = route(async (req: Request) => {
  const url = new URL(req.url);
  if (url.searchParams.get('action') === 'empty') return emptyBin(req);
  const b = await req.json().catch(() => null) as Body | null;
  if (!b || !b.code || (b.kind !== 'item' && b.kind !== 'record')) return Response.json({ error: 'Invalid input' }, { status: 400 });
  if (b.kind === 'item') {
    const s = await requirePermission('item.manage');
    const it = await db.item.findUnique({ where: { code: b.code } });
    if (!it || !it.deleted) return Response.json({ error: 'Not in the Recycle Bin' }, { status: 404 });
    await db.item.update({ where: { code: b.code }, data: { deleted: false, deletedAt: null, deletedBy: null } });
    await audit(s.uid, 'item.restore', { code: b.code, bin: true });
    return Response.json({ ok: true });
  }
  const s = await requirePermission('record.delete');
  const rec = await db.itemRecord.findUnique({ where: { code: b.code } });
  if (!rec || !rec.deleted) return Response.json({ error: 'Not in the Recycle Bin' }, { status: 404 });
  await db.itemRecord.update({ where: { code: b.code }, data: { deleted: false, deletedAt: null, deletedBy: null } });
  await audit(s.uid, 'record.restore', { code: b.code });
  return Response.json({ ok: true });
});

/** Permanently remove one item or record from the Recycle Bin (cannot be undone). */
export const DELETE = route(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  const kind = q.get('kind'); const code = q.get('code') ?? '';
  if (kind === 'item') {
    const s = await requirePermission('item.manage');
    const it = await db.item.findUnique({ where: { code } });
    if (!it || !it.deleted) return Response.json({ error: 'Not in the Recycle Bin' }, { status: 404 });
    await db.item.delete({ where: { code } });
    await audit(s.uid, 'item.purge', { code });
    return Response.json({ ok: true });
  }
  if (kind === 'record') {
    const s = await requirePermission('record.delete');
    const rec = await db.itemRecord.findUnique({ where: { code } });
    if (!rec || !rec.deleted) return Response.json({ error: 'Not in the Recycle Bin' }, { status: 404 });
    if (await db.stockMove.count({ where: { code } })) return Response.json({ error: 'This code has stock history, so it cannot be removed.' }, { status: 409 });
    await purgeRecord(rec, s.uid);
    await audit(s.uid, 'record.purge', { code });
    return Response.json({ ok: true });
  }
  return Response.json({ error: 'Invalid input' }, { status: 400 });
});

async function purgeRecord(rec: { code: string; itemCode: string; month: string; year: string; serial: string }, uid: string) {
  await db.$transaction([
    db.deletedRecord.upsert({ where: { code: rec.code }, update: {}, create: { code: rec.code, itemCode: rec.itemCode, month: rec.month, year: rec.year, serial: rec.serial, deletedBy: uid } }),
    db.itemRecord.delete({ where: { code: rec.code } }),
    db.itemPhoto.deleteMany({ where: { code: rec.code } }),
  ]);
}

/** Empty Recycle Bin: permanently removes every deleted item and record (skips any that now has stock history). */
async function emptyBin(req: Request) {
  const s = await requirePermission('item.manage');
  const [items, records] = await Promise.all([db.item.findMany({ where: { deleted: true } }), db.itemRecord.findMany({ where: { deleted: true } })]);
  let itemsDone = 0, recordsDone = 0, skipped = 0;
  for (const r of records) {
    if (await db.stockMove.count({ where: { code: r.code } })) { skipped++; continue; }
    await purgeRecord(r, s.uid); recordsDone++;
  }
  for (const it of items) { await db.item.delete({ where: { code: it.code } }); itemsDone++; }
  await audit(s.uid, 'recyclebin.empty', { items: itemsDone, records: recordsDone, skipped });
  return Response.json({ ok: true, items: itemsDone, records: recordsDone, skipped });
}
