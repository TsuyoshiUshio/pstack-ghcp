import { parseMoney } from './money.js';

export function monthlyReport(entries) {
  const months = new Map();
  for (const { date, kind, amount } of entries) {
    const month = date.slice(0, 7);
    const row = months.get(month) ?? { month, sales: 0, refunds: 0, total: 0 };
    if (kind === 'refund') row.refunds -= parseMoney(amount);
    else row.sales += parseMoney(amount);
    months.set(month, row);
  }
  return Array.from(months.values()).sort((a, b) => a.month.localeCompare(b.month)).map(row => {
    row.total = row.sales + row.refunds;
    for (const field of ['sales', 'refunds', 'total']) row[field] = Math.round(row[field] * 100) / 100;
    return row;
  });
}
