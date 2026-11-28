import { readFileSync } from 'node:fs';
import { COMMIT_MESSAGE } from './prose.mjs';
import { listVersionedFiles } from './versioned-files.mjs';

// WHY: one runner for every text check, so all of them take the same arguments:
// none (every versioned file), file paths, or `--message-file <path>` for the
// commit-msg hook. `find(text, path)` returns `{ line, message }` findings.
export const runTextCheck = (find, args, { listFiles, readFile }) => {
  const targets =
    args[0] === '--message-file'
      ? [{ path: args[1], as: COMMIT_MESSAGE }]
      : (args.length > 0 ? args : listFiles()).map((path) => ({ path, as: path }));
  const output = targets.flatMap(({ path, as }) =>
    find(readFile(path), as).map(({ line, message }) => `${path}:${line} ${message}`)
  );
  return { code: output.length > 0 ? 1 : 0, output };
};

export const runTextCheckCli = (find) => {
  const { code, output } = runTextCheck(find, process.argv.slice(2), {
    listFiles: listVersionedFiles,
    readFile: (path) => readFileSync(path, 'utf8'),
  });
  if (output.length > 0) console.error(output.join('\n'));
  process.exitCode = code;
};
