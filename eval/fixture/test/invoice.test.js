import assert from 'node:assert/strict';
import test from 'node:test';
import { calcTot } from '../src/invoice.js';

const lines = [{ quantity: 2, unitPrice: '50.00' }];

test('totals the lines', () => assert.equal(calcTot(lines), 100));
test('applies a discount', () => assert.equal(calcTot(lines, { discountPct: 20 }), 80));
test('adds tax', () => assert.equal(calcTot(lines, { taxPct: 10 }), 110));
test('charges tax on the discounted amount', () => {
  assert.equal(calcTot(lines, { discountPct: 20, taxPct: 10 }), 88);
});
