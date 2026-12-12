import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { route } from '@/lib/api';
export const GET = route(async () => { await requirePermission('record.read'); return Response.json(await db.item.findMany({ where: { active: true }, orderBy: { name: 'asc' } })); });
