/**
 * AV Creation – Item Code logic (TypeScript port of PART 1–3 of the original
 * "AV-Creation-Item-Code-System.html"). Business rules are UNCHANGED; only types were added.
 * Parity with the original is checked by tests/parity.test.ts.
 *
 * Code format: ITEM(3 letters) MONTH(2) YEAR(2) SERIAL(1-5 digits) RATE(first digit 1-9 + BLACKSMITH letters)
 */
export const DIGIT_TO_LETTER: Record<string, string> = { '0':'H','1':'B','2':'L','3':'A','4':'C','5':'K','6':'S','7':'M','8':'I','9':'T' };
export const LETTER_TO_DIGIT: Record<string, string> = Object.fromEntries(Object.entries(DIGIT_TO_LETTER).map(([d, l]) => [l, d]));
/** A rate key: digit -> letter. The default is BLACKSMITH. The owner may pick another (10 different letters) for NEW codes only. */
export type RateMap = Record<string, string>;
export const DEFAULT_KEY = 'HBLACKSMIT'; // letter for digit 0..9
/** "HBLACKSMIT" (index = digit) -> map; null if it is not exactly 10 different capital letters. */
export function mapFromKey(key: unknown): RateMap | null {
  const k = String(key ?? '').toUpperCase();
  if (!/^[A-Z]{10}$/.test(k) || new Set(k).size !== 10) return null;
  return Object.fromEntries(k.split('').map((l, d) => [String(d), l]));
}
export const keyOfMap = (m: RateMap): string => Array.from({ length: 10 }, (_, d) => m[String(d)]).join('');
const invert = (m: RateMap): Record<string, string> => Object.fromEntries(Object.entries(m).map(([d, l]) => [l, d]));
export const isDefaultMap = (m?: RateMap | null): boolean => !m || keyOfMap(m) === DEFAULT_KEY;

export const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'] as const;

export interface ItemDef { name: string; code: string }
export const DEFAULT_ITEMS: ItemDef[] = [
  { name:'Shirt', code:'SHT' }, { name:'Jacket', code:'JKT' }, { name:'Kurti', code:'KRT' }, { name:'Jeans', code:'JNS' },
  { name:'Odhani', code:'ODH' }, { name:'Lehenga', code:'LHG' }, { name:'Fabric', code:'FAB' }, { name:'Blouse', code:'BLS' },
];

export const CODE_PATTERN = /^([A-Z]{3})(\d{2})(\d{2})(\d{1,5})([1-9][HBLACKSMIT]+)$/;
export const SERIAL_MAX_DIGITS = 5;

export const pad = (v: string | number, n: number): string => String(v).padStart(n, '0');
export const isValidRate = (r: unknown): boolean => /^[1-9]\d+$/.test(String(r ?? '').trim()); // Rs 10 or more
export const isValidSerial = (s: unknown): boolean => new RegExp('^\\d{1,' + SERIAL_MAX_DIGITS + '}$').test(String(s ?? '').trim());

/** Rs 500 -> "5HH": first digit stays a number, the rest become BLACKSMITH letters. */
export function encodeRate(rate: string | number, map: RateMap = DIGIT_TO_LETTER): string {
  const s = String(rate).trim();
  if (!isValidRate(s)) throw new Error('Rate must be a whole number of ₹10 or more (e.g. 500).');
  return s[0] + s.slice(1).split('').map(d => map[d]).join('');
}
/** "5HH" -> 500 */
export function decodeRate(rateCode: string, map?: RateMap): number {
  const s = String(rateCode).trim().toUpperCase();
  if (!map) {
    if (!/^[1-9][HBLACKSMIT]*$/.test(s)) throw new Error('Rate code must be one digit (1–9) followed only by BLACKSMITH letters.');
    return Number(s[0] + s.slice(1).split('').map(l => LETTER_TO_DIGIT[l]).join(''));
  }
  const inv = invert(map);
  if (!/^[1-9][A-Z]*$/.test(s) || !s.slice(1).split('').every(l => l in inv)) throw new Error('Rate code must be one digit (1–9) followed only by the letters of your rate key.');
  return Number(s[0] + s.slice(1).split('').map(l => inv[l]).join(''));
}

export interface GenerateInput { itemCode?: unknown; month?: unknown; year?: unknown; serial?: unknown; rate?: unknown }
export interface CodeParts { itemCode: string; month: string; year: string; serial: string; rateCode: string; rate: number }
export type GenerateResult = { ok: true; code: string; parts: CodeParts } | { ok: false; errors: string[] };

export function generateCode(p: GenerateInput, map?: RateMap): GenerateResult {
  const errors: string[] = [];
  const itemCode = String(p.itemCode || '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(itemCode)) errors.push('Item code must be exactly 3 letters.');
  const m = Number(p.month);
  if (!Number.isInteger(m) || m < 1 || m > 12) errors.push('Month must be between 01 and 12.');
  const yRaw = String(p.year || '').trim();
  let yy = '';
  if (/^\d{4}$/.test(yRaw)) yy = yRaw.slice(2);
  else if (/^\d{2}$/.test(yRaw)) yy = yRaw;
  else errors.push('Year must be 2 digits (or a 4-digit year such as 2026).');
  const serial = String(p.serial ?? '').trim();
  if (!isValidSerial(serial)) errors.push(`Serial number must be 1 to ${SERIAL_MAX_DIGITS} digits (e.g. 12, 012 or 00012).`);
  let rateCode = '';
  if (!isValidRate(p.rate)) errors.push('Rate must be a whole number of ₹10 or more (e.g. 500).');
  else rateCode = encodeRate(p.rate as string | number, map ?? DIGIT_TO_LETTER);
  if (errors.length) return { ok: false, errors };
  const mm = pad(m, 2);
  return { ok: true, code: itemCode + mm + yy + serial + rateCode,
    parts: { itemCode, month: mm, year: yy, serial, rateCode, rate: Number(String(p.rate).trim()) } };
}

export interface DecodedCode {
  code: string; itemCode: string; itemName: string | null; month: string; monthName: string;
  year: string; fullYear: number; serial: string; rateCode: string; rate: number;
}
export type DecodeResult = { ok: true; data: DecodedCode } | { ok: false; errors: string[] };

/** Rate from a rate code with the current key; a code made with the original BLACKSMITH key is still understood. */
function rateOf(rc: string, map?: RateMap): number {
  if (!map) return decodeRate(rc);
  try { return decodeRate(rc, map); } catch { return decodeRate(rc); }
}
export function decodeCode(input: unknown, items?: ItemDef[], map?: RateMap): DecodeResult {
  const raw = String(input ?? '');
  if (!raw.trim()) return { ok: false, errors: ['Please enter an item code.'] };
  if (/\s/.test(raw)) return { ok: false, errors: ['Spaces are not allowed in an item code.'] };
  if (/[-–—_\/.,]/.test(raw)) return { ok: false, errors: ['Hyphens and separators are not allowed in an item code.'] };
  const code = raw.toUpperCase();
  const custom = !!map && !isDefaultMap(map);
  const match = (custom ? /^([A-Z]{3})(\d{2})(\d{2})(\d{1,5})([1-9][A-Z]+)$/ : CODE_PATTERN).exec(code);
  if (!match) {
    let e: string;
    if (!/^[A-Z]{3}/.test(code)) e = 'The first 3 characters must be letters (item code).';
    else if (!/^[A-Z]{3}\d{4}/.test(code)) e = 'After the item code there must be 4 digits: month (2) and year (2).';
    else {
      const [, digits, letters] = /^(\d*)(.*)$/.exec(code.slice(7)) as RegExpExecArray;
      if (digits.length < 2) e = 'The serial number and the rate are missing after the month and year.';
      else if (digits.length > SERIAL_MAX_DIGITS + 1) e = `The serial number can have at most ${SERIAL_MAX_DIGITS} digits.`;
      else if (!letters) e = 'The rate code letters are missing at the end (the rate must be ₹10 or more).';
      else if (digits.endsWith('0')) e = `The rate code "0${letters}" must start with a digit 1–9.`;
      else e = `The rate code "${digits.slice(-1)}${letters}" is not valid: after the first digit, only BLACKSMITH letters (B L A C K S M I T H) are allowed.`;
    }
    return { ok: false, errors: [e] };
  }
  const [, itemCode, mm, yy, serial, rateCode] = match as unknown as string[];
  let rate: number; try { rate = rateOf(rateCode, custom ? map : undefined); } catch { return { ok: false, errors: [`The rate code "${rateCode}" does not match the rate letters in use.`] }; }
  const m = Number(mm);
  if (m < 1 || m > 12) return { ok: false, errors: [`Month "${mm}" is not valid. It must be between 01 and 12.`] };
  const item = (items || []).find(i => i.code === itemCode);
  return { ok: true, data: { code, itemCode, itemName: item ? item.name : null, month: mm, monthName: MONTH_NAMES[m - 1],
    year: yy, fullYear: 2000 + Number(yy), serial, rateCode, rate } };
}

/* ---------------- Code 128 ---------------- */
export const C128: string[] = ['212222','222122','222221','121223','121322','131222','122213','122312','132212','221213','221312','231212','112232','122132','122231','113222','123122','123221','223211','221132','221231','213212','223112','312131','311222','321122','321221','312212','322112','322211','212123','212321','232121','111323','131123','131321','112313','132113','132311','211313','231113','231311','112133','112331','132131','113123','113321','133121','313121','211331','231131','213113','213311','213131','311123','311321','331121','312113','312311','332111','314111','221411','431111','111224','111422','121124','121421','141122','141221','112214','112412','122114','122411','142112','142211','241211','221114','413111','241112','134111','111242','121142','121241','114212','124112','124211','411212','421112','421211','212141','214121','412121','111143','111341','131141','114113','114311','411113','411311','113141','114131','311141','411131','211412','211214','211232','2331112'];

export function code128Values(text: string): number[] {
  const n = text.length, vals: number[] = [];
  for (let i = 0; i < n; i++) { const c = text.charCodeAt(i); if (c < 32 || c > 126) throw new Error('Barcode supports plain letters and digits only.'); }
  let set: 'B' | 'C' | null = null, i = 0;
  const isD = (k: number) => k < n && text.charCodeAt(k) >= 48 && text.charCodeAt(k) <= 57;
  const ensure = (s: 'B' | 'C') => { if (set === s) return; vals.push(set === null ? (s === 'B' ? 104 : 105) : (s === 'B' ? 100 : 99)); set = s; };
  while (i < n) {
    let run = 0; while (isD(i + run)) run++;
    const edge = i === 0 || i + run === n;
    if (run >= (edge ? 4 : 6)) {
      if (run % 2) { ensure('B'); vals.push(text.charCodeAt(i) - 32); i++; run--; }
      ensure('C');
      for (let k = 0; k < run; k += 2) { vals.push(Number(text.slice(i, i + 2))); i += 2; }
    } else { ensure('B'); vals.push(text.charCodeAt(i) - 32); i++; }
  }
  let sum = vals[0];
  for (let k = 1; k < vals.length; k++) sum += vals[k] * k;
  vals.push(sum % 103, 106);
  return vals;
}
export function code128Widths(text: string): number[] { return code128Values(text).map(v => C128[v]).join('').split('').map(Number); }

export function code128Read(widths: number[]): string | null {
  const syms: number[] = [];
  for (let i = 0; i < widths.length;) {
    const len = (widths.length - i === 7) ? 7 : 6;
    const p = widths.slice(i, i + len).join(''); const v = C128.indexOf(p);
    if (v < 0) return null; syms.push(v); i += len;
  }
  if (syms.pop() !== 106) return null;
  const chk = syms.pop() as number; let sum = syms[0];
  for (let k = 1; k < syms.length; k++) sum += syms[k] * k;
  if (sum % 103 !== chk) return null;
  let set: 'B' | 'C' | null = syms[0] === 105 ? 'C' : syms[0] === 104 ? 'B' : null, out = '';
  if (!set) return null;
  for (const v of syms.slice(1)) {
    if (v === 99) set = 'C'; else if (v === 100) set = 'B';
    else out += set === 'C' ? pad(v, 2) : String.fromCharCode(v + 32);
  }
  return out;
}

/** Barcode as an SVG sized in millimetres. xMm = one module in mm. gainMm = how much thinner each bar is printed
 *  (thermal printers spread ink, so bars come out fatter; trimming the right edge by 1 dot keeps the spaces open). */
export function barcodeSVG(text: string, xMm: number, hMm: number, gainMm = 0): string {
  const w = code128Widths(text); const total = w.reduce((a, b) => a + b, 0); const g = gainMm > 0 && gainMm < xMm ? gainMm / xMm : 0;
  let x = 1, rects = '';
  w.forEach((bw, k) => { if (k % 2 === 0) rects += `<rect x="${x}" y="0" width="${g ? +(bw - g).toFixed(4) : bw}" height="10"/>`; x += bw; });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${((total + 2) * xMm).toFixed(3)}mm" height="${hMm.toFixed(2)}mm" viewBox="0 0 ${total + 2} 10" preserveAspectRatio="none" shape-rendering="crispEdges" fill="#000">${rects}</svg>`;
}
