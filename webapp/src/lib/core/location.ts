/** Stock locations / stores. Old stock entries have no location and count as the default store. */
export const MAIN_STORE = 'Main Store';
export const locName = (l: string | null | undefined): string => l || MAIN_STORE;

/** Stock of one code at one location, worked out from the movements given. */
export function stockAtLocation(moves: { type: string; qty: number; location: string | null }[], loc: string): number {
  let n = 0; for (const m of moves) if (locName(m.location) === loc) n += m.type === 'IN' ? m.qty : -m.qty; return n;
}
/** Per-location totals (only places holding stock). */
export function stockByLocation(moves: { type: string; qty: number; location: string | null }[]): { name: string; qty: number }[] {
  const t = new Map<string, number>(); for (const m of moves) { const k = locName(m.location); t.set(k, (t.get(k) ?? 0) + (m.type === 'IN' ? m.qty : -m.qty)); }
  return [...t.entries()].filter(([, q]) => q !== 0).map(([name, qty]) => ({ name, qty }));
}
