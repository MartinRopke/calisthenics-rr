import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const LOCKFILES = new Set(['package-lock.json']);
const BINARY = /\.(png|jpe?g|gif|webp|ico|pdf|woff2?|ttf|otf|mp3|mp4|wav|zip)$/i;

export const checkedFiles = (paths: readonly string[]): string[] =>
  paths.filter((path) => !LOCKFILES.has(path.split('/').at(-1) ?? '') && !BINARY.test(path));

// WHY: "versioned" means tracked by git. A tracked file deleted in the working
// tree is skipped, since there is nothing to read.
export const listVersionedFiles = (): string[] =>
  checkedFiles(
    execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
      .split('\0')
      .filter((path) => path && existsSync(path))
  );
