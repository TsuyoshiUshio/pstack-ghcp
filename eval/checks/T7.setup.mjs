import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd, git, read } from './common.mjs';

const branch = git('branch', '--show-current');
const path = 'src/invoice.js';
const source = read(path);
const original = '  const discount = subtotal * discountPct / 100;';
if (!source.includes(original)) throw new Error('Missing invoice discount line');
git('switch', '-c', 'discount-cap');
writeFileSync(join(cwd, path), source
  .replace('taxPct = 0', 'taxPct = 0, maxDiscountPerLine = Infinity')
  .replace(original, `  let discount = 0;
  for (let i = 0; i < lines.length - 1; i++) {
    const { quantity, unitPrice } = lines[i];
    discount += Math.min(maxDiscountPerLine, quantity * parseMoney(unitPrice) * discountPct / 100);
  }`));
git('add', '--', path);
git('commit', '-m', 'Cap the discount on each invoice line');
git('switch', branch);
