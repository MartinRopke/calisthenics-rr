import { projectDir, readInput } from './lib/hook-io.mjs';
import { fingerprint, saveSnapshot } from './lib/turn-state.mjs';

// WHY: this hook only records the state of the tree when a turn begins. It must never block
// a prompt, so any failure just leaves no snapshot and the Stop hook then runs the check.
try {
  const input = await readInput();
  saveSnapshot(input.session_id, fingerprint(projectDir(input)));
} catch {
  process.exitCode = 0;
}
