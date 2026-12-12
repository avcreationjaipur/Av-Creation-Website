// Parity tests: TypeScript port vs the ORIGINAL JS (extracted by scripts/extract-original.mjs into tests/.original.cjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import * as ts from '../src/lib/core/coding.ts';

const require = createRequire(import.meta.url);
const origPath = new URL('./.original.cjs', import.meta.url).pathname;
const haveOrig = fs.existsSync(origPath);
// eslint-disable-next-line @typescript-eslint/no-require-imports
const orig = haveOrig ? require(origPath) : null;

const same = (a: () => unknown, b: () => unknown) => {
  const run = (f: () => unknown) => { try { return { v: f() }; } catch (e) { return { err: (e as Error).message }; } };
  assert.deepEqual(run(a), run(b));
};
let seed = 12345; const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;

test('built-in test cases from the original pass in the port', () => {
  const cases = orig ? orig.TEST_CASES : [
    { itemCode: 'SHT', month: 3, year: 2026, serial: '012', rate: 500, expected: 'SHT03260125HH' },
    { itemCode: 'KRT', month: 8, year: 2026, serial: '12345', rate: 240, expected: 'KRT0826123452CH' },
    { itemCode: 'FAB', month: 1, year: 2027, serial: '7', rate: 1500, expected: 'FAB012771KHH' }];
  for (const t of cases) {
    const g = ts.generateCode(t);
    assert.ok(g.ok); if (g.ok) assert.equal(g.code, t.expected);
    const d = ts.decodeCode(t.expected, ts.DEFAULT_ITEMS);
    assert.ok(d.ok);
    if (d.ok) { assert.equal(d.data.rate, t.rate); assert.equal(d.data.serial, t.serial); }
    assert.equal(ts.code128Read(ts.code128Widths(t.expected)), t.expected);
  }
});
test('rate cases', () => {
  const cases = orig ? orig.RATE_CASES : [{ rate: 500, expected: '5HH' }, { rate: 2501, expected: '2KHB' }];
  for (const t of cases) { assert.equal(ts.encodeRate(t.rate), t.expected); assert.equal(ts.decodeRate(t.expected), t.rate); }
});
test('rate below 10 / invalid is rejected', () => {
  for (const r of [0, 5, 9, -10, 10.5, '', 'abc']) assert.throws(() => ts.encodeRate(r as never));
});
test('C128 table identical to original', { skip: !haveOrig }, () => assert.deepEqual(ts.C128, orig.C128));
test('PARITY fuzz: generate/decode/rate/code128/barcodeSVG match the original (5000 random inputs)', { skip: !haveOrig }, () => {
  const items = ts.DEFAULT_ITEMS; const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < 5000; i++) {
    const p = { itemCode: [L[rnd(26)], L[rnd(26)], L[rnd(26)]].join('').slice(0, 2 + rnd(2)), month: rnd(15), year: [26, '2026', '2o', 99, ''][rnd(5)],
      serial: String(rnd(120000)).padStart(rnd(6), '0'), rate: [rnd(100000), String(rnd(9999)), '', 0, 10][rnd(5)] };
    same(() => ts.generateCode(p), () => orig.generateCode(p));
    const g = orig.generateCode(p);
    if (g.ok) {
      same(() => ts.decodeCode(g.code, items), () => orig.decodeCode(g.code, items));
      same(() => ts.code128Widths(g.code), () => orig.code128Widths(g.code));
      same(() => ts.code128Values(g.code), () => orig.code128Values(g.code));
      assert.equal(ts.barcodeSVG(g.code, 0.3, 12), orig.barcodeSVG(g.code, 0.3, 12));
      // NOTE: the original reader mis-reads a data pair "99" in set C as a switch code (self-test helper only; the barcode itself is encoded correctly). Port keeps identical behaviour.
      same(() => ts.code128Read(ts.code128Widths(g.code)), () => orig.code128Read(orig.code128Widths(g.code)));
    }
    const junk = ['', 'SHT0326', ' SHT03260125HH', 'sht03260125hh', 'SHT13260125HH', 'SHT03260120HH', 'SHT0326012XHH', 'AB-12', 'SHT03260125', 'SHT032601250H'][rnd(10)];
    same(() => ts.decodeCode(junk, items), () => orig.decodeCode(junk, items));
    const rr = [rnd(100000), String(rnd(999)), '5HH', '0HH', '5XH', 'T'][rnd(6)];
    same(() => ts.encodeRate(rr as never), () => orig.encodeRate(rr));
    same(() => ts.decodeRate(String(rr)), () => orig.decodeRate(String(rr)));
  }
});
