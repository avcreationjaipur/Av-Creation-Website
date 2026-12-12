import { gzipSync, gunzipSync } from 'node:zlib';
import { randomUUID } from 'node:crypto';
import { db } from '@/lib/db/prisma';

/** Snapshots live in their own table (created by bootstrap). Restore only ADDS what is missing – it never changes or deletes anything that exists. */
export const KEEP_AUTO = 14;
const DAY = 24 * 3600 * 1000;

export interface Counts { items: number; designs: number; records: number; stockMoves: number; locations: number; roles: number }
export interface Snapshot { id: string; createdAt: string; kind: string; counts: Counts | null; size: number }

/** All business data (no password hashes, no PIN, no photos). */
export async function buildBackup() {
  const [items, designs, records, stockMoves, locations, deleted, users, settings, roles, keyHistory] = await Promise.all([
    db.item.findMany(), db.design.findMany(), db.itemRecord.findMany(), db.stockMove.findMany(), db.location.findMany(), db.deletedRecord.findMany(),
    db.user.findMany({ select: { loginId: true, name: true, role: true, customRole: true, email: true, active: true, createdAt: true } }),
    db.setting.findMany(), db.customRole.findMany(), db.rateKeyHistory.findMany(),
  ]);
  const counts: Counts = { items: items.length, designs: designs.length, records: records.length, stockMoves: stockMoves.length, locations: locations.length, roles: roles.length };
  return { app: 'AV Creation Barcode', exportedAt: new Date().toISOString(), counts, items, designs, records, stockMoves, locations, deletedRecords: deleted, users, roles, rateKeyHistory: keyHistory,
    settings: settings.filter(x => !/pin|hash|secret|password/i.test(x.key)) };
}

export async function createSnapshot(kind: 'auto' | 'manual' | 'before-restore'): Promise<string> {
  const b = await buildBackup(); const id = randomUUID(); const data = gzipSync(Buffer.from(JSON.stringify(b)));
  await db.$executeRaw`INSERT INTO BackupSnapshot (id, kind, counts, data) VALUES (${id}, ${kind}, ${JSON.stringify(b.counts)}, ${data})`;
  await prune();
  return id;
}
async function prune() {
  const rows = await db.$queryRaw<{ id: string }[]>`SELECT id FROM BackupSnapshot WHERE kind = 'auto' ORDER BY createdAt DESC`;
  for (const r of rows.slice(KEEP_AUTO)) await db.$executeRaw`DELETE FROM BackupSnapshot WHERE id = ${r.id}`;
  const pre = await db.$queryRaw<{ id: string }[]>`SELECT id FROM BackupSnapshot WHERE kind = 'before-restore' ORDER BY createdAt DESC`;
  for (const r of pre.slice(5)) await db.$executeRaw`DELETE FROM BackupSnapshot WHERE id = ${r.id}`;
}
export async function listSnapshots(): Promise<Snapshot[]> {
  const rows = await db.$queryRaw<{ id: string; createdAt: Date; kind: string; counts: string | null; size: bigint | number }[]>`SELECT id, createdAt, kind, counts, LENGTH(data) AS size FROM BackupSnapshot ORDER BY createdAt DESC LIMIT 60`;
  return rows.map(r => { let c: Counts | null = null; try { c = r.counts ? JSON.parse(r.counts) : null; } catch { /* ignore */ } return { id: r.id, createdAt: new Date(r.createdAt).toISOString(), kind: r.kind, counts: c, size: Number(r.size) }; });
}
export async function loadSnapshot(id: string): Promise<Record<string, unknown> | null> {
  const rows = await db.$queryRaw<{ data: Buffer | Uint8Array }[]>`SELECT data FROM BackupSnapshot WHERE id = ${id}`;
  if (!rows[0]) return null;
  try { return JSON.parse(gunzipSync(Buffer.from(rows[0].data)).toString('utf8')); } catch { return null; }
}
export async function deleteSnapshot(id: string) { await db.$executeRaw`DELETE FROM BackupSnapshot WHERE id = ${id}`; }

export async function autoEnabled(): Promise<boolean> {
  const r = await db.setting.findUnique({ where: { key: 'autoBackup' } }).catch(() => null);
  if (!r) return true; try { return JSON.parse(r.value) !== false; } catch { return true; }
}
export async function setAutoEnabled(on: boolean) { await db.setting.upsert({ where: { key: 'autoBackup' }, update: { value: JSON.stringify(on) }, create: { key: 'autoBackup', value: JSON.stringify(on) } }); }

/** Makes the daily automatic backup if the last one is older than 24 hours (and the Owner has not switched it off). */
export async function ensureDaily(): Promise<boolean> {
  try {
    if (!(await autoEnabled())) return false;
    const last = await db.$queryRaw<{ createdAt: Date }[]>`SELECT createdAt FROM BackupSnapshot WHERE kind = 'auto' ORDER BY createdAt DESC LIMIT 1`;
    if (last[0] && Date.now() - new Date(last[0].createdAt).getTime() < DAY - 60_000) return false;
    await createSnapshot('auto'); return true;
  } catch (e) { console.error('[auto-backup] failed', e); return false; }
}
let started = false;
export function startAutoBackup() {
  if (started) return; started = true;
  setTimeout(() => { void ensureDaily(); }, 60_000);
  const t = setInterval(() => { void ensureDaily(); }, 3 * 3600 * 1000); t.unref?.();
}

/* ---------- restore (adds only what is missing) ---------- */
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
const fix = (o: unknown): Record<string, unknown> => Object.fromEntries(Object.entries(o as Record<string, unknown>).map(([k, v]) => [k, typeof v === 'string' && ISO.test(v) ? new Date(v) : v]));
const arr = (v: unknown): Record<string, unknown>[] => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') as Record<string, unknown>[] : [];

export interface RestorePlan { items: number; designs: number; locations: number; roles: number; records: number; stockMoves: number }
async function plan(b: Record<string, unknown>) {
  const [ei, ed, el, er, ec, es] = await Promise.all([db.item.findMany({ select: { code: true } }), db.design.findMany({ select: { name: true } }), db.location.findMany({ select: { name: true } }),
    db.customRole.findMany({ select: { name: true } }), db.itemRecord.findMany({ select: { code: true } }), db.stockMove.findMany({ select: { id: true } })]);
  const miss = (rows: Record<string, unknown>[], key: string, have: Set<string>) => rows.filter(r => typeof r[key] === 'string' && !have.has(r[key] as string));
  const items = miss(arr(b.items), 'code', new Set(ei.map(x => x.code))), designs = miss(arr(b.designs), 'name', new Set(ed.map(x => x.name))), locations = miss(arr(b.locations), 'name', new Set(el.map(x => x.name)));
  const roles = miss(arr(b.roles), 'name', new Set(er.map(x => x.name))), records = miss(arr(b.records), 'code', new Set(ec.map(x => x.code))), stockMoves = miss(arr(b.stockMoves), 'id', new Set(es.map(x => x.id)));
  return { items, designs, locations, roles, records, stockMoves };
}
export async function previewRestore(b: Record<string, unknown>): Promise<RestorePlan> {
  const p = await plan(b); return { items: p.items.length, designs: p.designs.length, locations: p.locations.length, roles: p.roles.length, records: p.records.length, stockMoves: p.stockMoves.length };
}
export async function applyRestore(b: Record<string, unknown>): Promise<RestorePlan> {
  const p = await plan(b);
  await db.$transaction(async tx => {
    if (p.items.length) await tx.item.createMany({ data: p.items.map(fix) as never, skipDuplicates: true });
    if (p.designs.length) await tx.design.createMany({ data: p.designs.map(fix) as never, skipDuplicates: true });
    if (p.locations.length) await tx.location.createMany({ data: p.locations.map(r => ({ ...fix(r), isDefault: false })) as never, skipDuplicates: true });
    if (p.roles.length) await tx.customRole.createMany({ data: p.roles.map(fix) as never, skipDuplicates: true });
    if (p.records.length) await tx.itemRecord.createMany({ data: p.records.map(fix) as never, skipDuplicates: true });
    const kh = arr(b.rateKeyHistory).filter(r => typeof r.version === 'number' && typeof r.letters === 'string').map(r => ({ version: r.version as number, letters: r.letters as string, createdBy: (r.createdBy as string | null) ?? null }));
    if (kh.length) await tx.rateKeyHistory.createMany({ data: kh, skipDuplicates: true }); // old rate-letter versions (only missing ones are added)
    if (p.stockMoves.length) await tx.stockMove.createMany({ data: p.stockMoves.map(fix) as never, skipDuplicates: true });
  }, { timeout: 60_000 });
  return { items: p.items.length, designs: p.designs.length, locations: p.locations.length, roles: p.roles.length, records: p.records.length, stockMoves: p.stockMoves.length };
}
