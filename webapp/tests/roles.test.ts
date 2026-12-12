import test from 'node:test';
import assert from 'node:assert/strict';
import { canS, baseFor } from '../src/lib/auth/roles.ts';

test('custom role narrows the base role', () => {
  assert.equal(canS({ role: 'ADMIN', perms: ['record.read'] }, 'settings.write'), false);
  assert.equal(canS({ role: 'ADMIN', perms: ['record.read', 'stock.read'] }, 'stock.read'), true);
});
test('no custom role = normal role rules', () => {
  assert.equal(canS({ role: 'STAFF' }, 'stock.write'), true);
  assert.equal(canS({ role: 'VIEWER' }, 'stock.write'), false);
});
test('custom role can never exceed its base role', () => {
  assert.equal(canS({ role: 'STAFF', perms: ['item.manage'] }, 'item.manage'), false);
  assert.equal(canS({ role: 'ADMIN', perms: ['user.manage'] }, 'user.manage'), false);
});
test('baseFor picks the smallest base role', () => {
  assert.equal(baseFor(['record.read', 'stock.read']), 'VIEWER');
  assert.equal(baseFor(['record.read', 'stock.write']), 'STAFF');
  assert.equal(baseFor(['record.read', 'export.read']), 'ADMIN');
});
