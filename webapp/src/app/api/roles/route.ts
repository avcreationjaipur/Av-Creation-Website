import { z } from 'zod';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';
import { ALL_PERMISSIONS, baseFor, type Permission } from '@/lib/auth/roles';

const GRANTABLE: Permission[] = ALL_PERMISSIONS.filter(p => p !== 'user.manage');
/** Marker for a scan-only role (Decode screen only; sees the product details and its Last Rate). Kept in the same permission list. */
const SCAN = 'scan.only';
const parse = (t: string): Permission[] => { try { return (JSON.parse(t) as string[]).filter(p => GRANTABLE.includes(p as Permission) || p === SCAN) as Permission[]; } catch { return []; } };

/** Owner only. Extra roles (Purchase, Stock, Barcode …) with their own permission list. */
export const GET = route(async () => {
  await requirePermission('user.manage');
  const [roles, users] = await Promise.all([db.customRole.findMany({ orderBy: { createdAt: 'asc' } }), db.user.groupBy({ by: ['customRole'], _count: { _all: true } })]);
  const n = new Map(users.map(u => [u.customRole ?? '', u._count._all]));
  return Response.json(roles.map(r => ({ name: r.name, baseRole: r.baseRole, perms: parse(r.perms), users: n.get(r.name) ?? 0 })));
});

const Body = z.object({ name: z.string().trim().min(2).max(30).regex(/^[A-Za-z][A-Za-z0-9 ]*$/, 'Role name: letters, digits and spaces.'), perms: z.array(z.string()).max(20) });
/** Create or update (same name = update). */
export const POST = route(async (req: Request) => {
  const s = await requirePermission('user.manage');
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: b.error.issues[0]?.message ?? 'Invalid input' }, { status: 422 });
  if (['owner', 'admin', 'staff', 'viewer'].includes(b.data.name.toLowerCase())) return Response.json({ error: 'That name is used by a built-in role.' }, { status: 422 });
  const scanRole = b.data.perms.includes(SCAN);
  const perms = scanRole ? (['record.read', SCAN] as unknown as Permission[]) : [...new Set(b.data.perms)].filter((p): p is Permission => GRANTABLE.includes(p as Permission));
  if (!scanRole && perms.some(p => p !== 'record.read' && p !== 'stock.read') && !perms.includes('record.read')) perms.push('record.read');
  const baseRole = scanRole ? 'VIEWER' as const : baseFor(perms);
  const data = { baseRole, perms: JSON.stringify(perms) };
  const had = await db.customRole.findUnique({ where: { name: b.data.name } });
  await db.customRole.upsert({ where: { name: b.data.name }, create: { name: b.data.name, ...data }, update: data });
  await audit(s.uid, had ? 'role.update' : 'role.create', { role: b.data.name, perms });
  return Response.json({ ok: true, baseRole, perms });
});

export const DELETE = route(async (req: Request) => {
  const s = await requirePermission('user.manage');
  const name = new URL(req.url).searchParams.get('name') ?? '';
  if (await db.user.count({ where: { customRole: name } })) return Response.json({ error: 'Users still have this role. Change their role first.' }, { status: 409 });
  await db.customRole.deleteMany({ where: { name } });
  await audit(s.uid, 'role.delete', { role: name });
  return Response.json({ ok: true });
});
