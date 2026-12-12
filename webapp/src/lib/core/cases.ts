/** Sample cases from the original tool (PART 3) plus the runners. */
import { DEFAULT_ITEMS, code128Read, code128Widths, decodeCode, decodeRate, encodeRate, generateCode } from './coding.ts';

export const TEST_CASES = [
  { itemCode: 'SHT', month: 3, year: 2026, serial: '012', rate: 500, expected: 'SHT03260125HH', name: 'Shirt' },
  { itemCode: 'KRT', month: 8, year: 2026, serial: '089', rate: 240, expected: 'KRT08260892CH', name: 'Kurti' },
  { itemCode: 'JNS', month: 11, year: 2025, serial: '104', rate: 190, expected: 'JNS11251041TH', name: 'Jeans' },
  { itemCode: 'JKT', month: 12, year: 2026, serial: '010', rate: 500, expected: 'JKT12260105HH', name: 'Jacket' },
  { itemCode: 'SHT', month: 3, year: 2026, serial: '12', rate: 500, expected: 'SHT0326125HH', name: 'Shirt' },
  { itemCode: 'KRT', month: 8, year: 2026, serial: '12345', rate: 240, expected: 'KRT0826123452CH', name: 'Kurti' },
  { itemCode: 'FAB', month: 1, year: 2027, serial: '7', rate: 1500, expected: 'FAB012771KHH', name: 'Fabric' },
] as const;
export const RATE_CASES = [
  { rate: 500, expected: '5HH' }, { rate: 240, expected: '2CH' }, { rate: 190, expected: '1TH' }, { rate: 125, expected: '1LK' },
  { rate: 185, expected: '1IK' }, { rate: 2501, expected: '2KHB' }, { rate: 1500, expected: '1KHH' },
] as const;

export function runCodeTests() {
  return TEST_CASES.map(t => {
    const g = generateCode(t);
    const d = g.ok ? decodeCode(g.code, DEFAULT_ITEMS) : null;
    const decodedOk = !!d && d.ok && d.data.itemCode === t.itemCode && Number(d.data.month) === t.month && d.data.fullYear === t.year && d.data.serial === t.serial && d.data.rate === t.rate;
    let bcOk = false; try { bcOk = g.ok && code128Read(code128Widths(g.code)) === g.code; } catch { /* unreadable */ }
    return { t, generated: g.ok ? g.code : '—', decoded: d && d.ok ? d.data : null, bcOk, pass: g.ok && g.code === t.expected && decodedOk && bcOk };
  });
}
export function runRateTests() {
  return RATE_CASES.map(t => { const enc = encodeRate(t.rate), dec = decodeRate(enc); return { t, enc, dec, pass: enc === t.expected && dec === t.rate }; });
}
