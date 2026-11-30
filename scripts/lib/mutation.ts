import { globSync } from 'node:fs';

export const filesToMutate = (patterns: readonly string[], cwd: string): string[] => {
  const include = patterns.filter((p) => !p.startsWith('!'));
  const exclude = patterns.filter((p) => p.startsWith('!')).map((p) => p.slice(1));
  return globSync(include, { cwd, exclude })
    .map((file) => file.split('\\').join('/'))
    .sort();
};
