import test from 'node:test';
import assert from 'node:assert/strict';
import { code128Widths } from '../src/lib/core/coding.ts';
import { scanRow, scanImage } from '../src/lib/core/scanrow.ts';

/** Draws a barcode into a pixel row: ppm = pixels per module, quiet zone in modules, optional blur and noise. */
function render(text: string, ppm: number, quiet = 10, noise = 0, blur = 0, seed = 1): number[] {
  const w = code128Widths(text); const px: number[] = []; let dark = true; let acc = 0;
  for (let i = 0; i < quiet * ppm; i++) px.push(255);
  for (const m of w) { acc += m * ppm; const target = Math.round(acc); while (px.length - quiet * ppm < target) px.push(dark ? 0 : 255); dark = !dark; }
  for (let i = 0; i < quiet * ppm; i++) px.push(255);
  let s = seed; const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  let out = px.map(v => Math.min(255, Math.max(0, v + (rnd() - 0.5) * noise * 2)));
  for (let b = 0; b < blur; b++) out = out.map((_, i) => ((out[i - 1] ?? out[i]) + out[i] * 2 + (out[i + 1] ?? out[i])) / 4);
  return out;
}

for (const code of ['BLS12260006HH', 'SHT0326012HH', 'JNS11251041TH', 'KRT08260892CH', 'LHG12260011LKH']) {
  test('reads ' + code + ' at several sizes', () => { for (const ppm of [2, 2.2, 3, 4.7]) assert.equal(scanRow(render(code, ppm)), code, `ppm ${ppm}`); });
  test('reads ' + code + ' upside down', () => { assert.equal(scanRow(render(code, 3).reverse()), code); });
}
test('reads a noisy, blurred row', () => { assert.equal(scanRow(render('BLS12260006HH', 3.4, 10, 25, 1, 7)), 'BLS12260006HH'); });
test('returns null for a plain row and for noise', () => {
  assert.equal(scanRow(new Array(400).fill(255)), null);
  let s = 3; const r = Array.from({ length: 400 }, () => { s = (s * 1664525 + 1013904223) % 4294967296; return (s / 4294967296) * 255; });
  assert.equal(scanRow(r), null);
});
test('scanImage finds a barcode in an RGBA picture', () => {
  const row = render('BLS12260006HH', 3); const w = row.length, h = 40; const img = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; img[o] = img[o + 1] = img[o + 2] = row[x]; img[o + 3] = 255; }
  assert.equal(scanImage(img, w, h), 'BLS12260006HH');
});
