import { db } from './db/prisma';
export async function audit(userId: string | null, action: string, detail?: unknown): Promise<void> {
  await db.auditLog.create({ data: { userId, action, detail: detail === undefined ? null : JSON.stringify(detail) } });
}
