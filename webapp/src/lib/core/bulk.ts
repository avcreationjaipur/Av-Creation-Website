/** Bulk print planning – port of bulkPlan() from the original tool, made pure (no DOM, no storage). */
import { generateCode, isValidRate, isValidSerial, pad, SERIAL_MAX_DIGITS, type CodeParts, type RateMap } from './coding.ts';
import { parseMrp } from './helpers.ts';

export interface BulkInput { mode: 'range' | 'single'; itemCode: string; month: string | number; year: string | number; from: string; to?: string; rate: string | number; mrp?: string | number; copies: string | number }
export interface ExistingRec { code: string; itemCode: string; month: string; year: string; serial: string; mrp: number | null }
export interface BulkRow { code: string; parts: CodeParts; exists?: ExistingRec; clash?: ExistingRec }
export type BulkPlan = { errs: string[] } | { errs?: undefined; list: BulkRow[]; copies: number; mrp: number | '' };

const int = (v: unknown, d = 0): number => { const x = parseInt(String(v), 10); return Number.isFinite(x) ? x : d; };

export function planBulk(inp: BulkInput, existing: ExistingRec[], map?: RateMap): BulkPlan {
  const single = inp.mode === 'single';
  const fromS = String(inp.from ?? '').trim(), toS = single ? fromS : String(inp.to ?? '').trim(), errs: string[] = [];
  if (!isValidSerial(fromS) || !isValidSerial(toS)) errs.push(`Serial numbers must be 1 to ${SERIAL_MAX_DIGITS} digits.`);
  const from = int(fromS, -1), to = int(toS, -1), width = fromS.length;
  if (!errs.length && to < from) errs.push('Serial to must be the same as or higher than serial from.');
  else if (!errs.length && to - from >= 500) errs.push('Please make at most 500 codes at a time.');
  if (!isValidRate(inp.rate)) errs.push('Rate must be a whole number of ₹10 or more (e.g. 500).');
  const mrp = parseMrp(inp.mrp); if (mrp === null) errs.push('MRP must be a number (e.g. 999), or leave it empty.');
  const copies = int(inp.copies, 0); if (copies < 1) errs.push('Number of labels must be 1 or more.');
  if (errs.length) return { errs };
  const byCode = new Map(existing.map(r => [r.code, r]));
  const list: BulkRow[] = [];
  for (let n = from; n <= to; n++) {
    const serial = n === from ? fromS : pad(n, width);
    const g = generateCode({ itemCode: inp.itemCode, month: inp.month, year: inp.year, serial, rate: inp.rate }, map);
    if (!g.ok) return { errs: g.errors };
    const exists = byCode.get(g.code);
    const clash = exists ? undefined : existing.find(r => r.itemCode === g.parts.itemCode && r.month === g.parts.month && r.year === g.parts.year && Number(r.serial) === n);
    list.push({ code: g.code, parts: g.parts, exists, clash });
  }
  return { list, copies, mrp: mrp as number | '' };
}
