// Label engine parity: TypeScript port vs the ORIGINAL (extracted into tests/.original.cjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import * as L from '../src/lib/core/label.ts';
import { generateCode, barcodeSVG, code128Read, code128Widths } from '../src/lib/core/coding.ts';

const require = createRequire(import.meta.url);
const origPath = new URL('./.original.cjs', import.meta.url).pathname;
const have = fs.existsSync(origPath);
const orig = have ? require(origPath) : null;
let seed = 99; const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;

test('built-in presets and default label identical to original', { skip: !have }, () => {
  assert.deepEqual(L.BUILTIN_PRESETS, orig.BUILTIN_PRESETS);
  const { thin, ...rest } = L.DEFAULT_LABEL; assert.equal(thin, true); // new: thermal fix on by default
  assert.deepEqual(rest, orig.DEFAULT_LABEL);
  for (const p of L.BUILTIN_PRESETS) assert.equal(L.presetPageW(p), orig.presetPageW(p));
});
test('labelHTML identical to original (800 random labels / presets / settings)', { skip: !have }, () => {
  const items = ['Shirt', 'Jacket', 'Odhani <b>', 'Kurti & Co'];
  for (let i = 0; i < 800; i++) {
    const g = generateCode({ itemCode: 'ABC', month: 1 + rnd(12), year: 2024 + rnd(5), serial: String(rnd(99999) + 1), rate: 10 + rnd(99990) });
    if (!g.ok) continue;
    const rec = { code: g.code, itemName: items[rnd(4)], month: g.parts.month, year: g.parts.year, serial: g.parts.serial, mrp: [0, '', null, 999, 1250.5][rnd(5)] };
    const p = L.BUILTIN_PRESETS[rnd(L.BUILTIN_PRESETS.length)];
    const cfg = JSON.parse(JSON.stringify(L.DEFAULT_LABEL));
    cfg.shop.show = rnd(2) === 1; cfg.item.show = rnd(2) === 1; cfg.mrp.show = rnd(2) === 1; cfg.border = rnd(2) === 1;
    cfg.line1 = { show: true, text: 'Item {ITEM} {MONTHNAME} {YEAR} #{SERIAL} {MRP}', font: 7 };
    cfg.module = rnd(5); cfg.barH = [0, 8, 12][rnd(3)]; cfg.pad = [0, 1.5, 3][rnd(3)]; cfg.offX = [0, 0.3, -1][rnd(3)]; cfg.offY = [0, 0.5][rnd(2)]; cfg.thin = false; // exact bars = original output
    const shop = ['AV Creation', 'Shop <1>'][rnd(2)];
    orig.setShop(shop);
    const a = L.labelHTML(rec, cfg, p, shop), b = orig.labelHTML(rec, cfg, p);
    assert.deepEqual(a, b);
  }
});
test('mergeLabelCfg fills defaults', () => {
  const c = L.mergeLabelCfg({ shop: { show: false }, pad: 3 });
  assert.equal(c.shop.show, false); assert.equal(c.shop.font, 8); assert.equal(c.pad, 3); assert.equal(c.item.font, 7); assert.equal(c.border, false);
});
test('printSheet: pages per row, copies, @page size', () => {
  const p = L.BUILTIN_PRESETS[1]; // 2 across
  const rec = { code: 'JKT1226125HH', itemName: 'Jacket', month: '12', year: '26', serial: '012', mrp: 999 };
  const s = L.printSheet([{ rec, copies: 3 }], p, L.DEFAULT_LABEL, 'AV Creation');
  assert.equal(s.count, 3); assert.equal((s.html.match(/class="pp"/g) ?? []).length, 2);
  assert.equal(s.pageCss, `@page{size:${L.presetPageW(p)}mm ${p.h}mm;margin:0}`);
  assert.equal(L.printSheet([{ rec, copies: 0 }], p, L.DEFAULT_LABEL, 'x').count, 0);
});

test('thermal fix: bars 1 dot thinner, same positions, still decodes', () => {
  const g = generateCode({ itemCode: 'LHG', month: 12, year: 2026, serial: '1', rate: 999 });
  assert.ok(g.ok);
  const a = barcodeSVG(g.code, 0.25, 10), b = barcodeSVG(g.code, 0.25, 10, 0.125);
  const xs = (s: string) => [...s.matchAll(/x="([\d.]+)"/g)].map(m => m[1]);
  const ws = (s: string) => [...s.matchAll(/width="([\d.]+)"/g)].slice(1).map(m => Number(m[1]));
  assert.deepEqual(xs(a), xs(b));
  ws(b).forEach((w, i) => assert.equal(+(ws(a)[i] - w).toFixed(4), 0.5));
  assert.equal(code128Read(code128Widths(g.code)), g.code);
});
