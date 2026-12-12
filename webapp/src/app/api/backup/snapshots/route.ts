import { gunzipSync } from 'node:zlib';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';
import { autoEnabled, createSnapshot, deleteSnapshot, ensureDaily, listSnapshots, setAutoEnabled } from '@/lib/backup';

/** Owner only. GET = list (also makes today's automatic backup if it is due). GET ?id=&download=1 = that backup as a JSON file. */
export const GET = route(async (req: Request) => {
  const s = await requirePermission('user.manage');
  const q = new URL(req.url).searchParams;
  if (q.get('download') && q.get('id')) {
    const rows = await db.$queryRaw<{ data: Buffer | Uint8Array; createdAt: Date }[]>`SELECT data, createdAt FROM BackupSnapshot WHERE id = ${q.get('id')!}`;
    if (!rows[0]) return Response.json({ error: 'Backup not found.' }, { status: 404 });
    await audit(s.uid, 'backup.download', { snapshot: q.get('id') });
    return new Response(new Uint8Array(gunzipSync(Buffer.from(rows[0].data))), { headers: { 'content-type': 'application/json', 'content-disposition': `attachment; filename="av-backup-${new Date(rows[0].createdAt).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json"`, 'cache-control': 'no-store' } });
  }
  await ensureDaily();
  return Response.json({ auto: await autoEnabled(), snapshots: await listSnapshots() });
});
/** POST {} = backup now. POST {auto: true|false} = switch the daily automatic backup on / off. */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('user.manage');
  const b = await req.json().catch(() => ({})) as { auto?: unknown };
  if (typeof b.auto === 'boolean') { await setAutoEnabled(b.auto); await audit(s.uid, 'backup.auto', { on: b.auto }); return Response.json({ ok: true, auto: b.auto }); }
  const id = await createSnapshot('manual'); await audit(s.uid, 'backup.create', { snapshot: id });
  return Response.json({ ok: true, id });
});
export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('user.manage');
  const id = new URL(req.url).searchParams.get('id') ?? '';
  await deleteSnapshot(id); await audit(s.uid, 'backup.delete', { snapshot: id });
  return Response.json({ ok: true });
});
