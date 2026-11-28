import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

test('prints CSV header and monthly rows and preserves the table default', () => {
  const run = (...args) => execFileSync(process.execPath, ['src/cli.js', 'report', 'data/sample.json', ...args], { encoding: 'utf8' });
  assert.deepEqual(run('--format', 'csv').trimEnd().split(/\r?\n/), [
    'month,sales,refunds,total',
    '2025-01,100.00,15.50,115.50',
    '2025-02,55.25,0.00,55.25',
  ]);
  assert.equal(run(), run('--format', 'table'));
  assert.match(run(), /^Month\s+Sales\s+Refunds\s+Total/);
});
