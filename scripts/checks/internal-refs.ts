import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { checkPullRequest, findInternalRefs } from './lib/internal-refs.ts';
import { COMMIT_MESSAGE, proseLines } from './lib/prose.ts';

// WHY: this check reads messages, not files. The tracker docs name .scratch/ on purpose.
const commitMessageOutput = (path: string): string[] =>
  proseLines(readFileSync(path, 'utf8'), COMMIT_MESSAGE).flatMap(({ line, text }) =>
    findInternalRefs(text).map((f) => `${path}:${String(line)} ${f.message}`)
  );

const pullRequestOutput = () => {
  const env = process.env;
  const log = execFileSync('git', ['log', '--format=%h%n%B%x00', env.PR_RANGE ?? ''], {
    encoding: 'utf8',
  });
  const commits = log
    .split('\u0000')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [sha = '', ...message] = entry.split('\n');
      return { sha, message: message.join('\n') };
    });
  return checkPullRequest({
    title: env.PR_TITLE ?? '',
    body: env.PR_BODY ?? '',
    branch: env.PR_BRANCH ?? '',
    commits,
  });
};

const [mode, path] = process.argv.slice(2);
const output =
  mode === '--message-file' && path
    ? commitMessageOutput(path)
    : mode === '--pull-request'
      ? pullRequestOutput()
      : null;

if (output === null) {
  console.error('usage: internal-refs.ts --message-file <path> | --pull-request');
  process.exitCode = 2;
} else {
  if (output.length > 0) {
    console.error(output.join('\n'));
    console.error('Name branches, commits and pull requests after the change, not after a ticket.');
  }
  process.exitCode = output.length > 0 ? 1 : 0;
}
