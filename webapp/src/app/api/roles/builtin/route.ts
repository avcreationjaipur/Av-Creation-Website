import { z } from 'zod';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
import { audit } from '@/lib/audit';
import { builtinPerms, setBuiltinPerms } from '@/lib/auth/builtin-perms';
import type { Role } from '@/lib/auth/roles';

/** Owner only. GET = permissions of Admin / Staff / Viewer; POST {role, perms} saves them, {role, reset:true} goes back to the default list. */
export const GET = route(async () => { await requirePermission('user.manage'); return Response.json(await builtinPerms()); });

const Body = z.object({ role: z.enum(['ADMIN', 'STAFF', 'VIEWER']), perms: z.array(z.string()).max(20).optional(), reset: z.boolean().optional() });
export const POST = route(async (req: Request) => {
  const s = await requirePermission('user.manage');
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: 'Invalid input' }, { status: 422 });
  const perms = await setBuiltinPerms(b.data.role as Role, b.data.reset ? null : b.data.perms ?? []);
  await audit(s.uid, b.data.reset ? 'role.builtin.reset' : 'role.builtin.update', { role: b.data.role, perms });
  return Response.json({ ok: true, perms });
});
