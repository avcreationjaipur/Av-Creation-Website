import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ITEMS, DEFAULT_KEY, decodeCode, decodeRate, encodeRate, generateCode, mapFromKey } from '../src/lib/core/coding.ts';

const KEY = 'QWERTYUIOP'; // digit 0=Q 1=W 2=E 3=R 4=T 5=Y 6=U 7=I 8=O 9=P
const map = mapFromKey(KEY)!;

test('rate key must be 10 different capital letters', () => {
  assert.ok(mapFromKey(DEFAULT_KEY));
  for (const bad of ['', 'ABC', 'AABCDEFGHI', 'ABCDEFGHI1', 'ABCDEFGHIJK', null, undefined]) assert.equal(mapFromKey(bad), null);
  assert.ok(mapFromKey('qwertyuiop'));
});
test('default (BLACKSMITH) behaviour is unchanged', () => {
  assert.equal(encodeRate(500), '5HH'); assert.equal(encodeRate(2501), '2KHB'); assert.equal(decodeRate('5HH'), 500);
  const g = generateCode({ itemCode: 'BLS', month: 12, year: 2026, serial: '7', rate: 500 });
  assert.ok(g.ok && g.code === 'BLS1226 7'.replace(' ', '') + '5HH');
});
test('custom key encodes new codes and reads them back', () => {
  assert.equal(encodeRate(500, map), '5QQ'); assert.equal(encodeRate(2501, map), '2YQW'); assert.equal(decodeRate('2YQW', map), 2501);
  const g = generateCode({ itemCode: 'BLS', month: 12, year: 2026, serial: '7', rate: 640 }, map);
  assert.ok(g.ok); if (!g.ok) return;
  assert.equal(g.code, 'BLS12267' + '6TQ');
  const d = decodeCode(g.code, DEFAULT_ITEMS, map); assert.ok(d.ok && d.data.rate === 640);
});
test('codes made with the old BLACKSMITH letters still read correctly after the key is changed', () => {
  const old = decodeCode('BLS12260066HH', DEFAULT_ITEMS, map);
  assert.ok(old.ok && old.data.rate === 600 && old.data.rateCode === '6HH');
});
test('a code with letters from neither key is rejected, not a crash', () => {
  const r = decodeCode('BLS122600' + '5ZZ', DEFAULT_ITEMS, map);
  assert.equal(r.ok, false);
});
