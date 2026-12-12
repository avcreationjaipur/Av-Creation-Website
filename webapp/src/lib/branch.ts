import { cookies } from 'next/headers';
import { db } from '@/lib/db/prisma';
import { MAIN_STORE, locName } from '@/lib/core/location';

/** The branch (store) chosen in the top bar. Kept in a cookie per browser. Empty = All branches. */
export const BRANCH_COOKIE = 'av_branch';

export interface Scope {
  branch: string | null;                      // null = all branches
  /** this stock movement belongs to the chosen branch */
  move: (m: { location: string | null }) => boolean;
  /** this saved code belongs to the chosen branch: made there (old codes = Main Store) or has stock movements there */
  rec: (r: { code: string; branch?: string | null }) => boolean;
}

export async function currentBranch(): Promise<string | null> {
  const v = (await cookies()).get(BRANCH_COOKIE)?.value; if (!v) return null;
  const name = decodeURIComponent(v);
  const l = await db.location.findUnique({ where: { name } }).catch(() => null);
  return l && l.active ? l.name : null;
}
/** Name stored on a NEW code: the chosen branch, or the default store when "All" is chosen. */
export async function branchForNew(): Promise<string> {
  const b = await currentBranch(); if (b) return b;
  const d = await db.location.findFirst({ where: { isDefault: true } }).catch(() => null);
  return d?.name ?? MAIN_STORE;
}
/** Filters for the chosen branch. `moves` = every movement already loaded (to know which codes had stock there). */
export async function branchScope(moves: { code: string; location: string | null }[]): Promise<Scope> {
  const branch = await currentBranch();
  if (!branch) return { branch: null, move: () => true, rec: () => true };
  const there = new Set(moves.filter(m => locName(m.location) === branch).map(m => m.code));
  return { branch, move: m => locName(m.location) === branch, rec: r => locName(r.branch) === branch || there.has(r.code) };
}
