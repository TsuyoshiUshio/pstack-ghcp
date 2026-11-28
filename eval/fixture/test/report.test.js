import assert from 'node:assert/strict';
import test from 'node:test';
import { monthlyReport } from '../src/report.js';

test('groups and sorts sales by month', () => {
  assert.deepEqual(monthlyReport([
    { date: '2025-02-01', kind: 'sale', amount: 10 },
    { date: '2025-01-01', kind: 'sale', amount: 1.231 },
    { date: '2025-01-31', kind: 'sale', amount: 2 },
  ]), [
    { month: '2025-01', sales: 3.23, refunds: 0, total: 3.23 },
    { month: '2025-02', sales: 10, refunds: 0, total: 10 },
  ]);
});
