import test from 'node:test';
import assert from 'node:assert/strict';
import { runCodeTests, runRateTests } from '../src/lib/core/cases.ts';
test('sample code cases all pass', () => { const r = runCodeTests(); assert.equal(r.length, 7); for (const x of r) assert.ok(x.pass, x.t.expected); });
test('rate cases all pass', () => { const r = runRateTests(); assert.equal(r.length, 7); for (const x of r) assert.ok(x.pass, x.t.expected); });
