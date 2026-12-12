export type Role = 'OWNER' | 'ADMIN' | 'STAFF' | 'VIEWER';
export type Permission = 'record.read' | 'record.create' | 'record.delete' | 'stock.read' | 'stock.write' | 'item.manage' | 'user.manage' | 'settings.write' | 'export.read';

const ALL: Permission[] = ['record.read', 'record.create', 'record.delete', 'stock.read', 'stock.write', 'item.manage', 'user.manage', 'settings.write', 'export.read'];
export const PERMISSIONS: Record<Role, Permission[]> = {
  OWNER: ALL,
  ADMIN: ALL.filter(p => p !== 'user.manage'),
  STAFF: ['record.read', 'record.create', 'record.delete', 'stock.read', 'stock.write'],
  VIEWER: ['record.read', 'stock.read'],
};
export const can = (role: Role, p: Permission): boolean => PERMISSIONS[role].includes(p);
