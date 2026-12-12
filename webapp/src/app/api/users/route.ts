import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';

const sel = { id: true, loginId: true, name: true, role: true, active: true, createdAt: true, lastLoginAt: true, email: true, customRole: true } as const;
export const GET = route(async () => { await requirePermission('user.manage'); return Response.json(await db.user.findMany({ select: sel, orderBy: { createdAt: 'asc' } })); });

const Create = z.object({ loginId: z.string().trim().regex(/^[A-Za-z0-9._-]{3,32}$/, 'Login ID: 3 to 32 letters or digits (a mobile number is fine).'), name: z.string().trim().min(1).max(60), role: z.string().max(40), email: z.string().trim().max(120).email('Email address is not valid.').optional().or(z.literal('')), password: z.string().min(8, 'Password must be at least 8 characters.').max(100) });
/** "ADMIN"/"STAFF"/"VIEWER" = built-in role; anything else must be the name of a custom role. */
async function resolveRole(v: string): Promise<{ role: 'ADMIN' | 'STAFF' | 'VIEWER'; customRole: string | null } | null> {
  if (v === 'ADMIN' || v === 'STAFF' || v === 'VIEWER') return { role: v, customRole: null };
  const cr = await db.customRole.findUnique({ where: { name: v } });
  return cr && cr.baseRole !== 'OWNER' ? { role: cr.baseRole as 'ADMIN' | 'STAFF' | 'VIEWER', customRole: cr.name } : null;
}
export const POST = route(async (req: Request) => {
  const s = await requirePermission('user.manage');
  const b = Create.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: b.error.issues[0]?.message ?? 'Invalid input' }, { status: 422 });
  if (await db.user.findUnique({ where: { loginId: b.data.loginId } })) return Response.json({ error: 'That login ID already exists.' }, { status: 409 });
  const rr = await resolveRole(b.data.role); if (!rr) return Response.json({ error: 'Unknown role.' }, { status: 422 });
  const u = await db.user.create({ data: { loginId: b.data.loginId, name: b.data.name, role: rr.role, customRole: rr.customRole, email: b.data.email || null, passwordHash: await bcrypt.hash(b.data.password, 12) }, select: sel });
  await audit(s.uid, 'user.create', { loginId: u.loginId, role: u.customRole ?? u.role });
  return Response.json(u);
});

const Patch = z.object({ name: z.string().trim().min(1).max(60).optional(), role: z.string().max(40).optional(), email: z.string().trim().max(120).email('Email address is not valid.').optional().or(z.literal('')), active: z.boolean().optional(), password: z.string().min(8, 'Password must be at least 8 characters.').max(100).optional() });
/** PATCH ?id= – change name / role / active / reset password. The Owner account itself cannot be changed here. */
export const PATCH = route(async (req: Request) => {
  const s = await requirePermission('user.manage');
  const id = new URL(req.url).searchParams.get('id') ?? '';
  const b = Patch.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: b.error.issues[0]?.message ?? 'Invalid input' }, { status: 422 });
  const u = await db.user.findUnique({ where: { id } });
  if (!u) return Response.json({ error: 'User not found.' }, { status: 404 });
  if (u.role === 'OWNER') return Response.json({ error: 'The Owner account cannot be changed here.' }, { status: 403 });
  const data: Record<string, unknown> = {};
  if (b.data.name !== undefined) data.name = b.data.name;
  if (b.data.role !== undefined) { const rr = await resolveRole(b.data.role); if (!rr) return Response.json({ error: 'Unknown role.' }, { status: 422 }); data.role = rr.role; data.customRole = rr.customRole; }
  if (b.data.email !== undefined) data.email = b.data.email || null;
  if (b.data.active !== undefined) data.active = b.data.active;
  if (b.data.password !== undefined) data.passwordHash = await bcrypt.hash(b.data.password, 12);
  await db.user.update({ where: { id }, data });
  await audit(s.uid, 'user.update', { loginId: u.loginId, fields: Object.keys(b.data) });
  return Response.json({ ok: true });
});
