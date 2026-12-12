import test from 'node:test';
import assert from 'node:assert/strict';
import { stockTotals, stockOf, nextSerial, parseMrp, fmtMrp, formatINR } from '../src/lib/core/helpers.ts';

test('stock: IN adds, OUT subtracts, per code', () => {
  const t = stockTotals([{ code: 'A', type: 'IN', qty: 12 }, { code: 'A', type: 'IN', qty: 3 }, { code: 'A', type: 'OUT', qty: 5 }, { code: 'B', type: 'IN', qty: 1 }]);
  assert.equal(stockOf('A', t), 10); assert.equal(stockOf('B', t), 1); assert.equal(stockOf('Z', t), 0);
});
test('nextSerial advances, keeps width, scoped by item/month/year', () => {
  const recs = [{ itemCode: 'JKT', month: '12', year: '26', serial: '012' }, { itemCode: 'JKT', month: '12', year: '26', serial: '013' }, { itemCode: 'SHT', month: '12', year: '26', serial: '500' }];
  assert.equal(nextSerial(recs, 'JKT', '12', '26'), '014');
  assert.equal(nextSerial(recs, 'KRT', '12', '26'), '001');
  assert.equal(nextSerial([{ itemCode: 'A', month: '01', year: '26', serial: '99999' }], 'A', '01', '26'), '');
});
test('parseMrp', () => {
  assert.equal(parseMrp(''), ''); assert.equal(parseMrp('999'), 999); assert.equal(parseMrp('99.5'), 99.5);
  for (const bad of ['0', '-1', 'abc', '1.234', '12345678']) assert.equal(parseMrp(bad), null);
});
test('formatting (en-IN)', () => { assert.equal(formatINR(125000), '₹1,25,000'); assert.equal(fmtMrp(999.5), '999.5'); });
