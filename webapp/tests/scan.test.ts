import test from 'node:test';
import assert from 'node:assert/strict';
import { extractCode } from '../src/lib/core/scan.ts';
test('extractCode', () => {
  assert.equal(extractCode('odh12260011ikh'), 'ODH12260011IKH');
  assert.equal(extractCode('avcreation.cloud/d/ODH12260011IKH'), 'ODH12260011IKH');
  assert.equal(extractCode('https://avcreation.cloud/d/odh12260011ikh'), 'ODH12260011IKH');
  assert.equal(extractCode('https://x.in/decode?code=SHT03260125HH'), 'SHT03260125HH');
  assert.equal(extractCode('  KRT0826123452CH \n'), 'KRT0826123452CH');
});
