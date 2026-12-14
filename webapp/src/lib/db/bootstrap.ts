/**
 * Idempotent, ADDITIVE startup setup (no shell is available on the staging host):
 *  - CREATE TABLE IF NOT EXISTS (never drops or alters anything)
 *  - creates the first OWNER user only if the users table is empty and SEED_OWNER_* env vars are set
 *  - inserts the default items only if the items table is empty
 */
import bcrypt from 'bcryptjs';
import { db } from './prisma';
import { DEFAULT_ITEMS } from '../core/coding';
import { READY_TEMPLATES } from '@/lib/core/ready-templates';

const T = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
const DDL = [
  'CREATE TABLE IF NOT EXISTS `RateKeyHistory` (id INT NOT NULL AUTO_INCREMENT, version INT NOT NULL, letters VARCHAR(10) NOT NULL, createdBy VARCHAR(191) NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (id), UNIQUE KEY RateKeyHistory_version_key (version))',
  `CREATE TABLE IF NOT EXISTS \`CustomRole\` (name VARCHAR(191) NOT NULL, baseRole ENUM('OWNER','ADMIN','STAFF','VIEWER') NOT NULL, perms TEXT NOT NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (name)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`User\` (id VARCHAR(191) NOT NULL, loginId VARCHAR(191) NOT NULL, name VARCHAR(191) NOT NULL, passwordHash VARCHAR(191) NOT NULL, role ENUM('OWNER','ADMIN','STAFF','VIEWER') NOT NULL DEFAULT 'STAFF', active TINYINT(1) NOT NULL DEFAULT 1, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), lastLoginAt DATETIME(3) NULL, PRIMARY KEY (id), UNIQUE KEY User_loginId_key (loginId)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`Item\` (code VARCHAR(191) NOT NULL, name VARCHAR(191) NOT NULL, active TINYINT(1) NOT NULL DEFAULT 1, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (code)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`ItemRecord\` (code VARCHAR(191) NOT NULL, itemCode VARCHAR(191) NOT NULL, itemName VARCHAR(191) NOT NULL, month VARCHAR(191) NOT NULL, year VARCHAR(191) NOT NULL, serial VARCHAR(191) NOT NULL, rate INT NOT NULL, rateCode VARCHAR(191) NOT NULL, mrp DECIMAL(9,2) NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), device VARCHAR(191) NULL, createdBy VARCHAR(191) NULL, PRIMARY KEY (code), KEY ItemRecord_itemCode_month_year_idx (itemCode, month, year)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`StockMove\` (id VARCHAR(191) NOT NULL, code VARCHAR(191) NOT NULL, type ENUM('IN','OUT') NOT NULL, qty INT NOT NULL, note VARCHAR(191) NULL, device VARCHAR(191) NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), createdBy VARCHAR(191) NULL, PRIMARY KEY (id), KEY StockMove_code_idx (code)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`Setting\` (\`key\` VARCHAR(191) NOT NULL, value TEXT NOT NULL, PRIMARY KEY (\`key\`)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`AuditLog\` (id VARCHAR(191) NOT NULL, userId VARCHAR(191) NULL, action VARCHAR(191) NOT NULL, detail TEXT NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (id), KEY AuditLog_createdAt_idx (createdAt), CONSTRAINT AuditLog_userId_fkey FOREIGN KEY (userId) REFERENCES \`User\`(id) ON DELETE SET NULL ON UPDATE CASCADE) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`Upload\` (id VARCHAR(191) NOT NULL, fileName VARCHAR(191) NOT NULL, mimeType VARCHAR(191) NOT NULL, size INT NOT NULL, storageKey VARCHAR(191) NOT NULL, refType VARCHAR(191) NULL, refId VARCHAR(191) NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), createdBy VARCHAR(191) NULL, PRIMARY KEY (id), UNIQUE KEY Upload_storageKey_key (storageKey)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`ItemPhoto\` (code VARCHAR(191) NOT NULL, mime VARCHAR(191) NOT NULL, data MEDIUMBLOB NOT NULL, size INT NOT NULL, updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), uploadedBy VARCHAR(191) NULL, PRIMARY KEY (code)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`DeletedRecord\` (code VARCHAR(191) NOT NULL, itemCode VARCHAR(191) NOT NULL, month VARCHAR(191) NOT NULL, year VARCHAR(191) NOT NULL, serial VARCHAR(191) NOT NULL, deletedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), deletedBy VARCHAR(191) NULL, PRIMARY KEY (code), KEY DeletedRecord_item_idx (itemCode, month, year)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`BackupSnapshot\` (id VARCHAR(191) NOT NULL, kind VARCHAR(30) NOT NULL, counts TEXT NULL, data LONGBLOB NOT NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (id), KEY BackupSnapshot_kind_createdAt (kind, createdAt)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`Design\` (name VARCHAR(191) NOT NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (name)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`Fabric\` (name VARCHAR(191) NOT NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), active TINYINT(1) NOT NULL DEFAULT 1, PRIMARY KEY (name)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`Location\` (name VARCHAR(191) NOT NULL, code VARCHAR(191) NOT NULL DEFAULT '', active TINYINT(1) NOT NULL DEFAULT 1, isDefault TINYINT(1) NOT NULL DEFAULT 0, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (name)) ${T}`,
  // "Add Item": saved details for a code that has not been generated yet (pending / draft).
  `CREATE TABLE IF NOT EXISTS \`DraftItem\` (id VARCHAR(191) NOT NULL, itemCode VARCHAR(191) NOT NULL, itemName VARCHAR(191) NOT NULL, design VARCHAR(191) NULL, fabricType VARCHAR(191) NULL, month VARCHAR(191) NULL, year VARCHAR(191) NULL, serial VARCHAR(191) NULL, rate VARCHAR(191) NULL, mrp VARCHAR(191) NULL, qty VARCHAR(191) NULL, fabricCost VARCHAR(191) NULL, workCost VARCHAR(191) NULL, laceCost VARCHAR(191) NULL, margin VARCHAR(191) NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), createdBy VARCHAR(191) NULL, PRIMARY KEY (id)) ${T}`,
  // Category & Design: multiple images per code (several rows can share the same 'CAT~'/'DES~' code), unlike ItemPhoto's one-per-code.
  `CREATE TABLE IF NOT EXISTS \`GalleryPhoto\` (id VARCHAR(191) NOT NULL, code VARCHAR(191) NOT NULL, mime VARCHAR(191) NOT NULL DEFAULT 'image/jpeg', data MEDIUMBLOB NOT NULL, size INT NOT NULL, sortOrder INT NOT NULL DEFAULT 0, uploadedBy VARCHAR(191) NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (id), KEY GalleryPhoto_code_idx (code)) ${T}`,
  // Branch-to-branch Stock Transfer: header + line items. Stock itself still moves through StockMove.
  `CREATE TABLE IF NOT EXISTS \`StockTransfer\` (id VARCHAR(191) NOT NULL, transferNo VARCHAR(191) NOT NULL, fromLocation VARCHAR(191) NOT NULL, toLocation VARCHAR(191) NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'DRAFT', refNo VARCHAR(191) NULL, remarks VARCHAR(255) NULL, transportName VARCHAR(191) NULL, vehicleNo VARCHAR(191) NULL, dispatchedBy VARCHAR(191) NULL, receivedBy VARCHAR(191) NULL, photoKey VARCHAR(191) NULL, createdBy VARCHAR(191) NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), dispatchedAt DATETIME(3) NULL, receivedAt DATETIME(3) NULL, cancelledAt DATETIME(3) NULL, cancelledBy VARCHAR(191) NULL, PRIMARY KEY (id), UNIQUE KEY StockTransfer_transferNo_key (transferNo)) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`StockTransferItem\` (id VARCHAR(191) NOT NULL, transferId VARCHAR(191) NOT NULL, code VARCHAR(191) NOT NULL, itemName VARCHAR(191) NOT NULL, qty INT NOT NULL, receivedQty INT NOT NULL DEFAULT 0, PRIMARY KEY (id), KEY StockTransferItem_transferId_idx (transferId)) ${T}`,
];
// Additive column changes (a duplicate-column error just means it already exists).
const ADD_COLS = ['ALTER TABLE `ItemRecord` ADD COLUMN branch VARCHAR(191) NULL', 'ALTER TABLE `ItemRecord` ADD COLUMN keyVer INT NULL', 'ALTER TABLE `StockMove` ADD COLUMN reverses VARCHAR(191) NULL', 'ALTER TABLE `ItemRecord` ADD COLUMN design VARCHAR(191) NULL', 'ALTER TABLE `ItemRecord` ADD COLUMN printCount INT NOT NULL DEFAULT 0', 'ALTER TABLE `Item` ADD COLUMN minStock INT NOT NULL DEFAULT 2', 'ALTER TABLE `StockMove` ADD COLUMN location VARCHAR(191) NULL', 'ALTER TABLE `Item` ADD COLUMN description VARCHAR(191) NULL', 'ALTER TABLE `Design` ADD COLUMN code VARCHAR(191) NULL', 'ALTER TABLE `Design` ADD COLUMN itemCode VARCHAR(191) NULL', 'ALTER TABLE `Design` ADD COLUMN active TINYINT(1) NOT NULL DEFAULT 1', 'ALTER TABLE `ItemRecord` ADD COLUMN minStock INT NULL', 'ALTER TABLE `ItemRecord` ADD COLUMN unit VARCHAR(20) NULL', 'ALTER TABLE `ItemRecord` ADD COLUMN remark VARCHAR(191) NULL', 'ALTER TABLE `User` ADD COLUMN email VARCHAR(191) NULL', 'ALTER TABLE `User` ADD COLUMN customRole VARCHAR(191) NULL', 'ALTER TABLE `AuditLog` ADD COLUMN ip VARCHAR(64) NULL', 'ALTER TABLE `AuditLog` ADD COLUMN device VARCHAR(255) NULL',
  // Recycle Bin: soft-delete columns. A deleted item/code sits here (deleted=1) until restored or permanently removed.
  'ALTER TABLE `Item` ADD COLUMN deleted TINYINT(1) NOT NULL DEFAULT 0', 'ALTER TABLE `Item` ADD COLUMN deletedAt DATETIME(3) NULL', 'ALTER TABLE `Item` ADD COLUMN deletedBy VARCHAR(191) NULL',
  'ALTER TABLE `ItemRecord` ADD COLUMN deleted TINYINT(1) NOT NULL DEFAULT 0', 'ALTER TABLE `ItemRecord` ADD COLUMN deletedAt DATETIME(3) NULL', 'ALTER TABLE `ItemRecord` ADD COLUMN deletedBy VARCHAR(191) NULL',
  // Fabric Type: a saved code can optionally carry a fabric name (Cotton, Silk, ...), managed under Category & Design.
  'ALTER TABLE `ItemRecord` ADD COLUMN fabricType VARCHAR(191) NULL',
  // Owner-only costing on Generate: fabric cost, work/labour on fabric, lace cost, margin.
  'ALTER TABLE `ItemRecord` ADD COLUMN fabricCost DECIMAL(9,2) NULL', 'ALTER TABLE `ItemRecord` ADD COLUMN workCost DECIMAL(9,2) NULL', 'ALTER TABLE `ItemRecord` ADD COLUMN laceCost DECIMAL(9,2) NULL', 'ALTER TABLE `ItemRecord` ADD COLUMN margin DECIMAL(9,2) NULL',
  // Wholesale Rate: auto = fabricCost + workCost + laceCost + margin (Owner-only).
  'ALTER TABLE `ItemRecord` ADD COLUMN wholesaleRate DECIMAL(9,2) NULL'];

// Earlier staging builds created these foreign keys; the original app keeps stock entries / saved codes when a code or item is deleted.
const DROP_FKS = ['ALTER TABLE `StockMove` DROP FOREIGN KEY StockMove_code_fkey', 'ALTER TABLE `ItemRecord` DROP FOREIGN KEY ItemRecord_itemCode_fkey'];

export async function bootstrap(): Promise<void> {
  for (const sql of DDL) await db.$executeRawUnsafe(sql);
  for (const sql of ADD_COLS) { try { await db.$executeRawUnsafe(sql); } catch { /* already added */ } }
  for (const sql of DROP_FKS) { try { await db.$executeRawUnsafe(sql); } catch { /* already gone */ } }
  await seedKeyHistory();
  await seedReadyTemplates();
  if (await db.user.count() === 0) {
    const login = process.env.SEED_OWNER_LOGIN, pass = process.env.SEED_OWNER_PASSWORD;
    if (login && pass && pass.length >= 10) {
      await db.user.create({ data: { loginId: login, name: process.env.SEED_OWNER_NAME || 'Owner', role: 'OWNER', passwordHash: await bcrypt.hash(pass, 12) } });
      console.log('[bootstrap] owner created');
    } else console.warn('[bootstrap] no users and SEED_OWNER_* not set – nobody can log in');
  }
  if (await db.item.count() === 0) await db.item.createMany({ data: DEFAULT_ITEMS });
  if (!(await db.location.findUnique({ where: { name: 'Main Store' } }))) await db.location.create({ data: { name: 'Main Store', code: 'WH', isDefault: true } });
}

/** Version 1 = original BLACKSMITH. If a custom key was already saved before history existed, it becomes version 2. */
async function seedKeyHistory(): Promise<void> {
  try {
    if (await db.rateKeyHistory.count() > 0) return;
    await db.rateKeyHistory.create({ data: { version: 1, letters: 'HBLACKSMIT' } });
    const r = await db.setting.findUnique({ where: { key: 'rateKey' } });
    if (r) { const k = JSON.parse(r.value); if (typeof k === 'string' && /^[A-Z]{10}$/.test(k) && k !== 'HBLACKSMIT') await db.rateKeyHistory.create({ data: { version: 2, letters: k } }); }
  } catch (e) { console.warn('[bootstrap] key history', e); }
}

/** Adds the ready-made AV Creation label templates to Saved Templates once (later edits / deletes are kept). */
async function seedReadyTemplates(): Promise<void> {
  try {
    const flags = new Set((await db.setting.findMany({ where: { key: { startsWith: 'tplSeed' } }, select: { key: true } })).map(r => r.key));
    const done = (id: string) => flags.has('tplSeed_' + id) || (flags.has('tplSeedAV1') && (id === 'tavclassic' || id === 'tavqr')); // each template is added once only
    const todo = READY_TEMPLATES.filter(t => !done(t.id)); if (!todo.length) return;
    const row = await db.setting.findUnique({ where: { key: 'templates' } });
    let list: { id: string }[] = []; try { list = row ? JSON.parse(row.value) : []; } catch { list = []; }
    const value = JSON.stringify([...list, ...todo.filter(t => !list.some(x => x.id === t.id))]);
    await db.setting.upsert({ where: { key: 'templates' }, update: { value }, create: { key: 'templates', value } });
    await db.setting.createMany({ data: todo.map(t => ({ key: 'tplSeed_' + t.id, value: '1' })), skipDuplicates: true });
  } catch (e) { console.warn('[bootstrap] ready templates', e); }
}
