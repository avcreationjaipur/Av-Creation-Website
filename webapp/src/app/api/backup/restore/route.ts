import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';
import { applyRestore, createSnapshot, loadSnapshot, previewRestore } from '@/lib/backup';

/**
 * Owner only. Body: { id } (a saved backup) or { data } (a downloaded backup file), and { dry: true } to only count.
 * Restore ONLY ADDS items / designs / locations / roles / saved codes / stock entries that are missing. Nothing that exists is changed or deleted.
 */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('user.manage');
  const b = await req.json().catch(() => null) as { id?: unknown; data?: unknown; dry?: unknown } | null;
  if (!b) return Response.json({ error: 'Invalid input' }, { status: 400 });
  const data = typeof b.id === 'string' ? await loadSnapshot(b.id) : (b.data && typeof b.data === 'object' ? b.data as Record<string, unknown> : null);
  if (!data || data.app !== 'AV Creation Barcode') return Response.json({ error: 'This is not an AV Creation backup file.' }, { status: 422 });
  if (b.dry) return Response.json({ ok: true, plan: await previewRestore(data) });
  await createSnapshot('before-restore'); // safety copy of today's data first
  const done = await applyRestore(data);
  await audit(s.uid, 'backup.restore', done as unknown as Record<string, unknown>);
  return Response.json({ ok: true, added: done });
});
