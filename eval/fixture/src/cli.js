#!/usr/bin/env node
import { readEntries } from './entries.js';
import { monthlyReport } from './report.js';
import { renderTable } from './table.js';

const [command, file, option, format, ...rest] = process.argv.slice(2);
try {
  if (command !== 'report' || !file || rest.length || (option && (option !== '--format' || format !== 'table'))) {
    throw new Error('Usage: ledger report <file.json> [--format table]');
  }
  console.log(renderTable(monthlyReport(await readEntries(file))));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
