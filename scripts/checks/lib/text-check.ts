import { readFileSync } from 'node:fs';
import { COMMIT_MESSAGE } from './prose.ts';
import { listVersionedFiles } from './versioned-files.ts';

export type Finding = Readonly<{ line: number; message: string }>;
export type FindInText = (text: string, path: string) => readonly Finding[];

type Io = Readonly<{
  listFiles: () => readonly string[];
  readFile: (path: string) => string;
}>;

// WHY: one runner for every text check, so all of them take the same arguments:
// none (every versioned file), file paths, or `--message-file <path>` for the
// commit-msg hook. `find(text, path)` returns `{ line, message }` findings.
export const runTextCheck = (
  find: FindInText,
  args: readonly string[],
  { listFiles, readFile }: Io
): { code: number; output: string[] } => {
  const targets =
    args[0] === '--message-file'
      ? [{ path: args[1] ?? '', as: COMMIT_MESSAGE }]
      : (args.length > 0 ? args : listFiles()).map((path) => ({ path, as: path }));
  const output = targets.flatMap(({ path, as }) =>
    find(readFile(path), as).map(({ line, message }) => `${path}:${String(line)} ${message}`)
  );
  return { code: output.length > 0 ? 1 : 0, output };
};

export const runTextCheckCli = (find: FindInText): void => {
  const { code, output } = runTextCheck(find, process.argv.slice(2), {
    listFiles: listVersionedFiles,
    readFile: (path) => readFileSync(path, 'utf8'),
  });
  if (output.length > 0) console.error(output.join('\n'));
  process.exitCode = code;
};
