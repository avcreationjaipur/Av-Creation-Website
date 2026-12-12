import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

export const GET = route(async () => {
  await requirePermission('record.read');
  const rows = await db.design.findMany({ orderBy: { name: 'asc' } });
  return Response.json(rows.map(r => r.name));
});
/** Add a Design / Type name (extra info on a code, never part of the code itself). */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('record.create');
  const b = await req.json().catch(() => null) as { name?: unknown } | null;
  const name = String(b?.name ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 40) return Response.json({ error: 'Design name must be 2 to 40 characters.' }, { status: 422 });
  const hit = (await db.design.findMany()).find(d => d.name.toLowerCase() === name.toLowerCase());
  if (hit) return Response.json({ name: hit.name, existed: true });
  await db.design.create({ data: { name } });
  await audit(s.uid, 'design.create', { name });
  return Response.json({ name }, { status: 201 });
});
