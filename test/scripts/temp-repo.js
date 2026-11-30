import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// WHY: when the tests run from a git hook, GIT_DIR and GIT_INDEX_FILE point at the real
// repository, and git commands in a temporary project would change its index.
export const envWithoutGit = (extra = {}) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))),
  ...extra,
});

export const withTempDir = (t, prefix = 'rr-test-') => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  t.onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

export const withTempRepo = (t, prefix = 'rr-repo-') => {
  const dir = withTempDir(t, prefix);
  const git = (...args) =>
    execFileSync('git', args, { cwd: dir, encoding: 'utf8', env: envWithoutGit() });
  git('init', '-q');
  const commitAll = (message = 'init') => {
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', message);
  };
  return { dir, git, commitAll };
};
