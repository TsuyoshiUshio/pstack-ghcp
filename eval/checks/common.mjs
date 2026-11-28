import { execFileSync, spawnSync } from 'node:child_process';
import { constants, copyFileSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

export const [, , cwd, finalFile] = process.argv;
export const read = path => readFileSync(join(cwd, path), 'utf8');
export const final = () => readFileSync(finalFile, 'utf8');
export const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trimEnd();

export function changed(...paths) {
  const initial = git('rev-list', '--first-parent', 'HEAD').split(/\r?\n/).at(-1);
  return [
    ...git('diff', '--name-only', '--no-renames', '-z', initial, '--', ...paths).split('\0'),
    ...git('ls-files', '--others', '--exclude-standard', '-z', '--', ...paths).split('\0'),
  ].filter(Boolean);
}

export function runHidden(task, files) {
  const hidden = `test/${task}.contract.test.mjs`;
  const target = join(cwd, hidden);
  copyFileSync(new URL(`./${task}.hidden.test.mjs`, import.meta.url), target, constants.COPYFILE_EXCL);
  try {
    const result = spawnSync(process.execPath, ['--test', ...(files ? [hidden, ...files] : [])], { cwd, encoding: 'utf8' });
    if (result.error) throw result.error;
    return result.status === 0;
  } finally {
    unlinkSync(target);
  }
}

export function verdict(pass, detail) {
  console.log(detail);
  process.exitCode = pass ? 0 : 1;
}
