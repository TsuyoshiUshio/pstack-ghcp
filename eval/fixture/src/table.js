import { formatMoney } from './money.js';

export function renderTable(rows) {
  return [
    'Month    Sales       Refunds     Total',
    ...rows.map(({ month, sales, refunds, total }) =>
      `${month}  ${[sales, refunds, total].map(value => formatMoney(value).padEnd(10)).join('  ').trimEnd()}`),
  ].join('\n');
}
