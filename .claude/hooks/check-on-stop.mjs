import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { feedBack, projectDir, readInput } from './lib/hook-io.mjs';
import { fingerprint, loadTurnStart, shouldCheck } from './lib/turn-state.mjs';

const input = await readInput();
const project = projectDir(input);
const run = shouldCheck({
  stopHookActive: input.stop_hook_active === true,
  before: loadTurnStart(input.session_id),
  after: fingerprint(project),
});

if (run) {
  const result = spawnSync(process.execPath, [join(project, 'scripts', 'check.mjs'), 'fast'], {
    cwd: project,
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
    feedBack(
      `npm run check:fast fails after the changes of this turn. Fix it before you stop:\n${output}`
    );
  }
}
