import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { envWithoutGit } from './temp-repo.js';

const hooks = fileURLToPath(new URL('../../.claude/hooks/', import.meta.url));

export const runHook = (script, input, env = {}) =>
  spawnSync(process.execPath, [`${hooks}${script}`], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: envWithoutGit(env),
  });
