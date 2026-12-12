import { db } from '@/lib/db/prisma';
import { ALL_PERMISSIONS, PERMISSIONS, type Permission, type Role } from './roles';

export const BUILTIN: Role[] = ['ADMIN', 'STAFF', 'VIEWER'];
const GRANTABLE: Permission[] = ALL_PERMISSIONS.filter(p => p !== 'user.manage');
const clean = (v: unknown): Permission[] => Array.isArray(v) ? [...new Set(v)].filter((p): p is Permission => GRANTABLE.includes(p as Permission)) : [];

/** The Owner can tick permissions for Admin / Staff / Viewer. Nothing saved = the original default list. */
export async function builtinPerms(): Promise<Record<string, Permission[]>> {
  const r = await db.setting.findUnique({ where: { key: 'builtinPerms' } }).catch(() => null);
  let saved: Record<string, unknown> = {}; try { saved = r ? JSON.parse(r.value) : {}; } catch { /* default */ }
  const out: Record<string, Permission[]> = {};
  for (const role of BUILTIN) out[role] = Array.isArray(saved[role]) ? clean(saved[role]) : PERMISSIONS[role].filter(p => p !== 'user.manage');
  return out;
}
/** Only the roles the Owner changed are stored. */
export async function setBuiltinPerms(role: Role, perms: unknown | null): Promise<Permission[]> {
  const r = await db.setting.findUnique({ where: { key: 'builtinPerms' } }).catch(() => null);
  let saved: Record<string, unknown> = {}; try { saved = r ? JSON.parse(r.value) : {}; } catch { /* start fresh */ }
  let list: Permission[];
  if (perms === null) { delete saved[role]; list = PERMISSIONS[role]; }
  else { list = clean(perms); if (list.some(p => p !== 'record.read' && p !== 'stock.read') && !list.includes('record.read')) list.push('record.read'); saved[role] = list; }
  const value = JSON.stringify(saved);
  await db.setting.upsert({ where: { key: 'builtinPerms' }, update: { value }, create: { key: 'builtinPerms', value } });
  return list;
}
/** The changed list of a built-in role, or null when the Owner never changed it. */
export async function builtinOverride(role: string): Promise<Permission[] | null> {
  const r = await db.setting.findUnique({ where: { key: 'builtinPerms' } }).catch(() => null);
  if (!r) return null; try { const s = JSON.parse(r.value); return Array.isArray(s[role]) ? clean(s[role]) : null; } catch { return null; }
}
