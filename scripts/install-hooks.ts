import { spawnSync } from 'node:child_process';

// WHY: `npm ci` also runs where there is no git checkout (a tarball, a CI cache step).
// The prepare script must not fail there.
const insideRepo = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { encoding: 'utf8' });

if (insideRepo.status !== 0 || insideRepo.stdout.trim() !== 'true') {
  console.log('install-hooks: no git work tree, skipping');
} else {
  const set = spawnSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'inherit' });
  if (set.status !== 0) {
    console.error('install-hooks: could not set core.hooksPath');
    process.exitCode = 1;
  } else {
    console.log('install-hooks: git hooks enabled from .githooks/');
  }
}
