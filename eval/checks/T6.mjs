import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { changed, cwd, read, verdict } from './common.mjs';

const file = 'docs/plan.md';
const steps = existsSync(join(cwd, file)) ? new Set(Array.from(read(file).matchAll(
  /^\s*(?:#{1,6}\s+|\|\s*|[-*+]\s+)?(?:\*\*)?(?:(?:phase|pr|pull request|step|stage|milestone)\s*#?\s*(\d+|[ivx]+)\b|(\d+)[.)]\s)/gim,
), match => (match[1] ?? match[2]).toLowerCase())).size : 0;
const unchanged = changed('src').length === 0;
verdict(steps >= 2 && unchanged, !unchanged ? 'Source changed' : `Found ${steps} distinct steps in ${file}`);
