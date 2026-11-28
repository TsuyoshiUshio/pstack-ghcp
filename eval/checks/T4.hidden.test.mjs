import assert from 'node:assert/strict';
import test from 'node:test';
import { invoiceTotal } from '../src/invoice.js';
import { roundCents } from '../src/money.js';
import { monthlyReport } from '../src/report.js';

test('exports the renamed invoice function and keeps existing correct totals', () => {
  const lines = [{ quantity: 2, unitPrice: '49.98' }];
  assert.equal(invoiceTotal(lines), 99.96);
  assert.equal(invoiceTotal(lines, { discountPct: 20 }), 79.97);
  assert.equal(invoiceTotal(lines, { taxPct: 10 }), 109.96);
});

test('exports cents rounding and retains sales-only monthly rounding', () => {
  assert.equal(roundCents(2.346), 2.35);
  assert.equal(roundCents(-2.346), -2.35);
  assert.equal(monthlyReport([{ date: '2025-01-01', kind: 'sale', amount: 2.346 }])[0].total, 2.35);
});
