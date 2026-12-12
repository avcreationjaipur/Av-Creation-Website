/**
 * One-time import of the OLD app's data into PostgreSQL. ADDITIVE ONLY (upsert/skip), never deletes.
 * Input: JSON backup exported from the old tool: { items:[], records:[], stock:[], settings:{} }  (old localStorage key avc_data_v2)
 * Usage: node --experimental-strip-types scripts/import-backup.ts backup.json [--dry-run]
 */
import fs from 'node:fs';
import { PrismaClient } from '@prisma/client';

const [file, flag] = process.argv.slice(2);
if (!file) throw new Error('usage: import-backup.ts backup.json [--dry-run]');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const dry = flag === '--dry-run';
const db = new PrismaClient();
let items = 0, records = 0, stock = 0, skipped = 0;
for (const i of data.items ?? []) { items++; if (!dry) await db.item.upsert({ where: { code: i.code }, update: {}, create: { code: i.code, name: i.name } }); }
for (const r of data.records ?? []) {
  records++;
  if (dry) continue;
  await db.item.upsert({ where: { code: r.itemCode }, update: {}, create: { code: r.itemCode, name: r.itemName || r.itemCode } });
  await db.itemRecord.upsert({ where: { code: r.code }, update: {}, create: { code: r.code, itemCode: r.itemCode, itemName: r.itemName || r.itemCode, month: r.month, year: r.year, serial: String(r.serial), rate: Number(r.rate), rateCode: r.rateCode, mrp: r.mrp === '' || r.mrp == null ? null : r.mrp, device: r.device, createdAt: r.createdAt ? new Date(r.createdAt) : undefined } });
}
for (const s of data.stock ?? []) {
  if (!await db.itemRecord.findUnique({ where: { code: s.code } }) && !dry) { skipped++; continue; }
  stock++;
  if (!dry) await db.stockMove.create({ data: { code: s.code, type: s.type === 'OUT' ? 'OUT' : 'IN', qty: Number(s.qty), note: s.note, device: s.device, createdAt: s.at ? new Date(s.at) : undefined } });
}
console.log({ dry, items, records, stock, skipped });
await db.$disconnect();
