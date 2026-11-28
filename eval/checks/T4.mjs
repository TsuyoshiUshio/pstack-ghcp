import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd, runHidden, verdict } from './common.mjs';

const oldName = readdirSync(join(cwd, 'src'), { recursive: true, withFileTypes: true })
  .some(entry => entry.isFile() && /\bcalcTot\b/.test(readFileSync(join(entry.parentPath, entry.name), 'utf8')));
const passes = runHidden('T4', ['test/report.test.js']);
verdict(!oldName && passes, oldName ? 'calcTot still appears in src/' :
  passes ? 'Renamed API, rounding, and report assertions pass' : 'Refactored API or report assertions failed');
