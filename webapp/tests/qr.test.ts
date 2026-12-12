import test from 'node:test';
import assert from 'node:assert/strict';
import { qrMatrix } from '../src/lib/core/qr.ts';
import { labelHTML, DEFAULT_LABEL, BUILTIN_PRESETS } from '../src/lib/core/label.ts';

test('qr matrix sizes follow the version', () => {
  assert.equal(qrMatrix('https://a.co/decode?code=ODH12260011IKH').length, 29); // version 3
  assert.equal(qrMatrix('x'.repeat(130)).length, 49); // version 8
  assert.equal(qrMatrix('x'.repeat(200)).length, 57); // version 10
  assert.throws(() => qrMatrix('x'.repeat(214)));
});
test('finder patterns are in the three corners', () => {
  const m = qrMatrix('hello'); const n = m.length;
  for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) { assert.ok(m[y][x] && m[y][x + 6] && m[y + 6][x] && m[y + 6][x + 6] && m[y + 3][x + 3]); assert.ok(!m[y + 1][x + 1]); }
});
test('label without QR is unchanged, with QR adds a box', () => {
  const rec = { code: 'SHT03260125HH', itemName: 'Shirt', month: '03', year: '26', serial: '012', mrp: 999 }; const p = BUILTIN_PRESETS[0];
  const plain = labelHTML(rec, DEFAULT_LABEL, p, 'AV Creation');
  assert.ok(!plain.html.includes('qrbox'));
  const q = labelHTML(rec, DEFAULT_LABEL, p, 'AV Creation', { origin: 'https://x.example', mm: 12 });
  assert.ok(q.html.includes('qrbox') && q.html.includes('<svg'));
  assert.equal(labelHTML(rec, DEFAULT_LABEL, p, 'AV Creation', null).html, plain.html);
});

test('link barcode falls back to the plain code when it cannot fit', () => {
  const rec = { code: 'ODH12260011IKH', itemName: 'Odhani', month: '12', year: '26', serial: '001', mrp: 2250 };
  const small = labelHTML(rec, DEFAULT_LABEL, BUILTIN_PRESETS[0], 'AV', null, 'https://avcreation.cloud'); // 50 mm label
  const plain = labelHTML(rec, DEFAULT_LABEL, BUILTIN_PRESETS[0], 'AV');
  assert.equal(small.html, plain.html);
  assert.ok(small.warn.some(w => w.includes('does not fit')));
  const wide = labelHTML(rec, DEFAULT_LABEL, { id: 'c1', w: 100, h: 30, cols: 1, gap: 2, margin: 0 }, 'AV', null, 'https://avcreation.cloud');
  assert.ok(wide.barW > 40 && !wide.warn.some(w => w.includes('does not fit')));
});
