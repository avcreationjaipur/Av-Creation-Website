import test from 'node:test';
import assert from 'node:assert/strict';
import { templateHTML, validTemplate, labelHTML, BUILTIN_PRESETS, DEFAULT_LABEL, type Template } from '../src/lib/core/label.ts';

const rec = { code: 'SHT03260125HH', itemName: 'Shirt', month: '03', year: '26', serial: '125', mrp: 999 };
const tpl: Template = { id: 't1', name: 'Test', w: 50, h: 25, radius: 2, border: false, elements: [
  { id: 'a', type: 'text', x: 1, y: 1, w: 48, h: 4, text: '{ITEM} – MRP {MRP}', font: 8, bold: true, align: 'center', color: '#000000' },
  { id: 'b', type: 'barcode', x: 2, y: 6, w: 46, h: 12 },
  { id: 'c', type: 'text', x: 1, y: 19, w: 48, h: 4, text: '{CODE}', font: 7, align: 'center' },
] };

test('template renders text placeholders and a barcode inside the label', () => {
  const r = templateHTML(rec, tpl, 'AV Creation', 'https://example.com');
  assert.match(r.html, /Shirt – MRP 999/); assert.match(r.html, /SHT03260125HH/); assert.match(r.html, /<svg/);
  assert.ok(r.dots >= 1 && r.barW <= 46, `barcode ${r.barW} mm must fit in 46 mm`);
  assert.equal(r.warn.filter(w => /too narrow/.test(w)).length, 0);
});
test('a barcode box that is too narrow gives a warning (never silently cut off)', () => {
  const t = { ...tpl, elements: [{ id: 'b', type: 'barcode' as const, x: 0, y: 0, w: 20, h: 10 }] };
  assert.ok(templateHTML(rec, t, 'S', '').warn.some(w => /too narrow/.test(w)));
});
test('QR element is drawn from the link', () => {
  const t = { ...tpl, elements: [{ id: 'q', type: 'qr' as const, x: 0, y: 0, w: 12, h: 12 }] };
  assert.match(templateHTML(rec, t, 'S', 'https://x.test').html, /<svg/);
});
test('text is escaped', () => {
  const t = { ...tpl, elements: [{ id: 'a', type: 'text' as const, x: 0, y: 0, w: 20, h: 5, text: '<b>x</b>' }] };
  assert.ok(!templateHTML(rec, t, 'S', '').html.includes('<b>x</b>'));
});
test('labelHTML uses the template when the preset has one', () => {
  const html = labelHTML(rec, DEFAULT_LABEL, { ...BUILTIN_PRESETS[0], tpl }, 'S').html;
  assert.match(html, /Shirt – MRP 999/);
});
test('validTemplate accepts good templates and rejects bad ones', () => {
  assert.ok(validTemplate(tpl));
  assert.ok(!validTemplate({ ...tpl, w: 500 }));
  assert.ok(!validTemplate({ ...tpl, id: 'bad id!' }));
  assert.ok(!validTemplate({ ...tpl, elements: [{ id: 'x', type: 'text', x: 0, y: 0, w: 5, h: 5, color: 'red' }] }));
  assert.ok(!validTemplate({ ...tpl, elements: [{ id: 'x', type: 'image', x: 0, y: 0, w: 5, h: 5, src: 'http://evil/x.png' }] }));
  assert.ok(validTemplate({ ...tpl, elements: [{ id: 'x', type: 'image', x: 0, y: 0, w: 5, h: 5, src: 'data:image/png;base64,AAAA' }] }));
});
