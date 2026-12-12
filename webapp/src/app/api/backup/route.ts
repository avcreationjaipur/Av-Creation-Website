import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

/** Owner only: one JSON file with all business data (no password hashes, no PIN, no photos). */
export const GET = route(async () => {
  const s = await requirePermission('user.manage');
  const [items, designs, records, stockMoves, locations, deleted, users, settings, roles] = await Promise.all([
    db.item.findMany(), db.design.findMany(), db.itemRecord.findMany(), db.stockMove.findMany(), db.location.findMany(), db.deletedRecord.findMany(),
    db.user.findMany({ select: { loginId: true, name: true, role: true, customRole: true, email: true, active: true, createdAt: true } }),
    db.setting.findMany(), db.customRole.findMany(),
  ]);
  const body = { app: 'AV Creation Barcode', exportedAt: new Date().toISOString(), counts: { items: items.length, designs: designs.length, records: records.length, stockMoves: stockMoves.length },
    items, designs, records, stockMoves, locations, deletedRecords: deleted, users, roles, settings: settings.filter(x => !/pin|hash|secret|password/i.test(x.key)) };
  await audit(s.uid, 'backup.download', body.counts);
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'content-disposition': `attachment; filename="av-backup-${new Date().toISOString().slice(0, 10)}.json"`, 'cache-control': 'no-store' } });
});
