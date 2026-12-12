import { db } from '@/lib/db/prisma';
import { requirePermission } from '@/lib/auth/session';
import { decodeCode } from '@/lib/core/coding';
import { route } from '@/lib/api';
export const GET = route(async (req: Request) => {
  await requirePermission('record.read');
  const items = await db.item.findMany();
  return Response.json(decodeCode(new URL(req.url).searchParams.get('code'), items));
});
