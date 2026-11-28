import { parseMoney } from './money.js';

export function calcTot(lines, { discountPct = 0, taxPct = 0 } = {}) {
  const subtotal = lines.reduce((sum, { quantity, unitPrice }) => sum + quantity * parseMoney(unitPrice), 0);
  const tax = subtotal * taxPct / 100;
  const discount = subtotal * discountPct / 100;
  const total = subtotal + tax - discount;
  return Math.round(total * 100) / 100;
}
