export function parseMoney(value) {
  const amount = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (!Number.isFinite(amount)) throw new TypeError('Expected a dollar amount');
  return amount;
}

export function formatMoney(amount) {
  return amount.toFixed(2);
}
