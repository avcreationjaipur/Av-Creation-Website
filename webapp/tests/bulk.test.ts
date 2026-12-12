import test from 'node:test';
import assert from 'node:assert/strict';
import { planBulk, type ExistingRec } from '../src/lib/core/bulk.ts';

const base = { mode: 'range' as const, itemCode: 'JKT', month: 12, year: 2026, from: '001', to: '010', rate: 500, mrp: '999', copies: 1 };
test('range keeps digits typed: 001..010, 1..10', () => {
  const a = planBulk(base, []); assert.ok(!a.errs); if (!a.errs) { assert.equal(a.list.length, 10); assert.equal(a.list[0].parts.serial, '001'); assert.equal(a.list[9].parts.serial, '010'); assert.equal(a.list[0].code, 'JKT1226001' + '5HH'); }
  const b = planBulk({ ...base, from: '1', to: '10' }, []); if (!b.errs) { assert.equal(b.list[0].parts.serial, '1'); assert.equal(b.list[9].parts.serial, '10'); }
});
test('single mode = one serial', () => { const p = planBulk({ ...base, mode: 'single', from: '7', copies: 5 }, []); assert.ok(!p.errs); if (!p.errs) { assert.equal(p.list.length, 1); assert.equal(p.copies, 5); } });
test('existing code is flagged; same serial with other digits is a clash', () => {
  const ex: ExistingRec[] = [{ code: 'JKT1226001' + '5HH', itemCode: 'JKT', month: '12', year: '26', serial: '001', mrp: null }, { code: 'JKT122602' + '5HH', itemCode: 'JKT', month: '12', year: '26', serial: '02', mrp: null }];
  const p = planBulk(base, ex); assert.ok(!p.errs);
  if (!p.errs) { assert.ok(p.list[0].exists); assert.ok(!p.list[0].clash); assert.ok(p.list[1].clash); assert.equal(p.list[2].exists, undefined); }
});
test('validation errors', () => {
  assert.ok(planBulk({ ...base, from: '10', to: '5' }, []).errs?.length);
  assert.ok(planBulk({ ...base, from: '1', to: '600' }, []).errs?.length);
  assert.ok(planBulk({ ...base, rate: 5 }, []).errs?.length);
  assert.ok(planBulk({ ...base, mrp: 'abc' }, []).errs?.length);
  assert.ok(planBulk({ ...base, copies: 0 }, []).errs?.length);
  assert.ok(planBulk({ ...base, from: '123456', to: '123456' }, []).errs?.length);
});
