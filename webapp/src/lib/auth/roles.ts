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

/** Permission check for a signed-in user: a custom role narrows the base role to its own list. */
/** A custom role never exceeds its base role; a built-in role the Owner ticked by hand (`free`) is exactly what was ticked. */
export const canS = (s: { role: Role; perms?: Permission[] | null; free?: boolean }, p: Permission): boolean => (s.perms ? s.perms.includes(p) && (!!s.free || can(s.role, p)) : can(s.role, p));
export const ALL_PERMISSIONS = ALL;
/** Module-wise view of the permissions (what the Roles screen shows). */
export const PERM_GROUPS: { module: string; items: { key: Permission; label: string }[] }[] = [
  { module: 'Barcodes (Generate, Bulk, Saved Codes, Decode)', items: [{ key: 'record.read', label: 'View' }, { key: 'record.create', label: 'Create / Print' }, { key: 'record.delete', label: 'Delete' }] },
  { module: 'Stock (Stock In/Out, Current Stock, Reports)', items: [{ key: 'stock.read', label: 'View' }, { key: 'stock.write', label: 'Stock In / Out' }] },
  { module: 'Item Master, Category & Design', items: [{ key: 'item.manage', label: 'Manage' }] },
  { module: 'Settings, Label Designer, Activity Logs', items: [{ key: 'settings.write', label: 'Manage' }] },
  { module: 'Export', items: [{ key: 'export.read', label: 'Export data' }] },
];
export const baseFor = (perms: Permission[]): Role => perms.some(p => p === 'item.manage' || p === 'settings.write' || p === 'export.read') ? 'ADMIN' : perms.some(p => p === 'record.create' || p === 'record.delete' || p === 'stock.write') ? 'STAFF' : 'VIEWER';
