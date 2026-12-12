/** Pure helpers ported from the original app (stock, serial, MRP, formatting). No DB, no DOM. */
import { pad } from './coding.ts';

export interface StockMoveLike { code: string; type: 'IN' | 'OUT' | string; qty: number }
export interface RecordLike { itemCode: string; month: string; year: string; serial: string }

export const formatINR = (n: unknown): string => '₹' + Number(n || 0).toLocaleString('en-IN');
export const fmtMrp = (v: unknown): string => Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export function stockTotals(moves: StockMoveLike[]): Map<string, { in: number; out: number }> {
  const m = new Map<string, { in: number; out: number }>();
  for (const s of moves) {
    const t = m.get(s.code) || { in: 0, out: 0 };
    if (s.type === 'OUT') t.out += s.qty; else t.in += s.qty;
    m.set(s.code, t);
  }
  return m;
}
export const stockOf = (code: string, totals: Map<string, { in: number; out: number }>): number => {
  const t = totals.get(code);
  return t ? t.in - t.out : 0;
};

export const int = (v: unknown, d = 0): number => { const x = parseInt(String(v), 10); return Number.isFinite(x) ? x : d; };

/** Next free serial for item + month + year; keeps the width of the last serial used (3 by default). '' when exhausted. */
export function nextSerial(records: RecordLike[], itemCode: string, mm: string, yy: string): string {
  let max = 0, width = 3;
  records.forEach(r => {
    if (r.itemCode === itemCode && r.month === mm && r.year === yy && int(r.serial) >= max) { max = int(r.serial); width = String(r.serial).length; }
  });
  const n = max + 1;
  return n > 99999 ? '' : pad(n, width);
}

/** MRP: '' when empty, a number when valid, null when invalid. Never part of the code. */
export function parseMrp(v: unknown): number | '' | null {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s) || Number(s) <= 0) return null;
  return Number(s);
}
