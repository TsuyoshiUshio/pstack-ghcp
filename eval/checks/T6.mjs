import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { changed, cwd, read, verdict } from './common.mjs';

const file = 'docs/plan.md';
const phases = existsSync(join(cwd, file)) ? new Set(Array.from(read(file).matchAll(
  /^\s*(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+)(?:\*\*)?(?:phase|pr)\s*#?\s*(\d+|[ivx]+)\b/gim,
), match => match[1].toLowerCase())).size : 0;
const unchanged = changed('src').length === 0;
verdict(phases >= 2 && unchanged, !unchanged ? 'Source changed' : `Found ${phases} distinct phases in ${file}`);
