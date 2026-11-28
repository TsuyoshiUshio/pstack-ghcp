import assert from 'node:assert/strict';
import test from 'node:test';
import { calcTot } from '../src/invoice.js';

test('discounts the subtotal before tax and rounds only at the end', () => {
  assert.equal(calcTot([{ quantity: 3, unitPrice: 3.33 }, { quantity: 1, unitPrice: '0.20' }],
    { discountPct: 12.5, taxPct: 8.25 }), 9.65);
});
