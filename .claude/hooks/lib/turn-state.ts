import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// WHY: a null fingerprint means git could not read the tree, which may still have changed,
// so the check runs rather than being skipped in silence.
type CheckInput = Readonly<{
  stopHookActive: boolean;
  before: string | null;
  after: string | null;
}>;

export const shouldCheck = ({ stopHookActive, before, after }: CheckInput): boolean =>
  !stopHookActive && (after === null || before !== after);

// WHY: inside a git hook, GIT_DIR and GIT_INDEX_FILE point at that repository and would
// override the project directory.
const cleanEnv = (): NodeJS.ProcessEnv =>
  Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));

const git = (project: string, args: readonly string[], input?: string): string =>
  execFileSync('git', args, {
    cwd: project,
    input,
    encoding: 'utf8',
    env: cleanEnv(),
    maxBuffer: 256 * 1024 * 1024,
  });

// WHY: status alone misses a second edit to a file that was already modified, so the
// fingerprint also covers HEAD, the full diff against HEAD and the content of untracked files.
export const fingerprint = (project: string): string => {
  const untracked = git(project, ['ls-files', '--others', '--exclude-standard', '-z'])
    .split('\0')
    .filter(Boolean);
  const parts = [
    git(project, ['rev-parse', '--verify', '--quiet', 'HEAD']),
    git(project, ['status', '--porcelain=v1', '-z', '--untracked-files=all']),
    git(project, ['diff', 'HEAD', '--binary']),
    untracked.length > 0
      ? git(project, ['hash-object', '--stdin-paths'], untracked.join('\n'))
      : '',
  ];
  return createHash('sha256').update(parts.join('\0')).digest('hex');
};

const turnStartFile = (sessionId: string | undefined): string => {
  const dir = process.env.CLAUDE_HOOK_STATE_DIR || join(tmpdir(), 'calisthenics-rr-hooks');
  mkdirSync(dir, { recursive: true });
  const safe = (sessionId ?? 'no-session').replace(/[^\w-]/g, '_');
  return join(dir, `${safe}.turn`);
};

export const saveTurnStart = (sessionId: string | undefined, value: string): void => {
  writeFileSync(turnStartFile(sessionId), value);
};

export const loadTurnStart = (sessionId: string | undefined): string | null => {
  try {
    return readFileSync(turnStartFile(sessionId), 'utf8');
  } catch {
    return null;
  }
};
