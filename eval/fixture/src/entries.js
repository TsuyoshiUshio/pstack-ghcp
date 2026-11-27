import { readFile } from 'node:fs/promises';

export async function readEntries(file) {
  const entries = JSON.parse(await readFile(file, 'utf8'));
  if (!Array.isArray(entries)) throw new TypeError('Expected a list of entries');
  return entries;
}
