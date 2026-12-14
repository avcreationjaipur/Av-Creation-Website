import { db } from '@/lib/db/prisma';
import { canS } from '@/lib/auth/roles';
import { requirePermission } from '@/lib/auth/session';
import { getRateMap, getRateKeyVer } from '@/lib/rate-key';
import { branchForNew } from '@/lib/branch';
import { planBulk, type BulkInput, type ExistingRec } from '@/lib/core/bulk';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

type Body = BulkInput & { action: 'preview' | 'save'; stock?: boolean; design?: string; fabricType?: string };

/** Bulk: preview a run of serials, or save the new codes (+ optional stock in). Printing happens in the browser from the returned records. */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('record.create');
  const b = await req.json().catch(() => null) as Body | null;
  if (!b || typeof b !== 'object') return Response.json({ errors: ['Invalid input'] }, { status: 400 });
  if (b.action === 'save' && b.stock && !canS(s, 'stock.write')) return Response.json({ errors: ['You are not allowed to add stock.'] }, { status: 403 });

  const item = await db.item.findFirst({ where: { code: String(b.itemCode ?? '').toUpperCase(), deleted: false } });
  if (!item) return Response.json({ errors: ['Please choose an item name.'] }, { status: 422 });
  const design = String(b.design ?? '').trim().slice(0, 40);
  if (design && !(await db.design.findUnique({ where: { name: design } }))) return Response.json({ errors: ['Unknown design. Add it first.'] }, { status: 422 });
  const fabricType = String(b.fabricType ?? '').trim().slice(0, 40);
  if (fabricType && !(await db.fabric.findUnique({ where: { name: fabricType } }))) return Response.json({ errors: ['Unknown fabric. Add it first.'] }, { status: 422 });
  const yy = String(b.year ?? '').slice(-2), mm = String(b.month ?? '').padStart(2, '0');
  const rows = await db.itemRecord.findMany({ where: { itemCode: item.code, month: mm, year: yy }, select: { code: true, itemCode: true, month: true, year: true, serial: true, mrp: true } });
  const gone = await db.deletedRecord.findMany({ where: { itemCode: item.code, month: mm, year: yy }, select: { code: true, itemCode: true, month: true, year: true, serial: true } });
  const existing: ExistingRec[] = [...rows.map(r => ({ ...r, mrp: r.mrp === null ? null : Number(r.mrp) })), ...gone.map(r => ({ ...r, code: 'DELETED:' + r.code, mrp: null }))]; // deleted serials count as used
  const keyVer = await getRateKeyVer(); const branch = await branchForNew();
  const plan = planBulk({ ...b, itemCode: item.code }, existing, await getRateMap());
  if (plan.errs) return Response.json({ errors: plan.errs }, { status: 422 });

  const usable = plan.list.filter(o => !o.clash), fresh = usable.filter(o => !o.exists);
  const summary = plan.list.map((o, i) => ({ n: i + 1, code: o.code, serial: o.parts.serial, status: o.clash ? 'clash' : o.exists ? 'exists' : 'new', clashWith: o.clash?.code ?? null }));
  const counts = { codes: usable.length, fresh: fresh.length, labels: usable.length * plan.copies, skipped: plan.list.length - usable.length };
  if (b.action !== 'save') return Response.json({ list: summary, counts, copies: plan.copies });

  const mrpVal = plan.mrp === '' ? null : plan.mrp;
  await db.$transaction(async tx => {
    if (fresh.length) await tx.itemRecord.createMany({ data: fresh.map(o => ({ code: o.code, itemCode: item.code, itemName: item.name, month: o.parts.month, year: o.parts.year, serial: o.parts.serial, rate: o.parts.rate, rateCode: o.parts.rateCode, mrp: mrpVal, design: design || null, fabricType: fabricType || null, createdBy: s.uid, keyVer, branch })) });
    if (plan.mrp !== '') for (const o of usable) if (o.exists && o.exists.mrp !== plan.mrp) await tx.itemRecord.update({ where: { code: o.code }, data: { mrp: plan.mrp } });
    if (b.stock) await tx.stockMove.createMany({ data: usable.map(o => ({ code: o.code, type: 'IN' as const, qty: plan.copies, note: 'Bulk print', location: branch, createdBy: s.uid })) });
  });
  await audit(s.uid, 'bulk.save', { item: item.code, month: mm, year: yy, ...counts, stock: !!b.stock });
  return Response.json({
    list: summary, counts, copies: plan.copies,
    records: usable.map(o => ({ code: o.code, itemName: item.name, month: o.parts.month, year: o.parts.year, serial: o.parts.serial, mrp: mrpVal ?? o.exists?.mrp ?? null, rate: o.parts.rate, fresh: !o.exists })),
  });
});
