import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const hooks = fileURLToPath(new URL('../../.claude/hooks/', import.meta.url));

// WHY: when the tests run from a git hook, GIT_DIR and GIT_INDEX_FILE point at the real
// repository, and git commands in a temporary project would change its index.
export const envWithoutGit = (extra = {}) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))),
  ...extra,
});

export const runHook = (script, input, env = {}) =>
  spawnSync(process.execPath, [`${hooks}${script}`], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: envWithoutGit(env),
  });
