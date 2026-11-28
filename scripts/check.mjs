import { delimiter, join } from 'node:path';
import { execStep, runChecks, selectSteps } from './lib/check-runner.mjs';
import { STEPS } from './check-steps.mjs';

const suite = process.argv[2] ?? 'full';
const steps = selectSteps(STEPS, suite);
process.env.PATH = [join(process.cwd(), 'node_modules', '.bin'), process.env.PATH].join(delimiter);

const started = Date.now();
const result = await runChecks(steps, { exec: execStep });
const seconds = ((Date.now() - started) / 1000).toFixed(1);

if (result.ok) {
  console.log(`check ${suite} passed: ${steps.map((s) => s.name).join(', ')} (${seconds} s)`);
} else {
  console.error(result.report);
  process.exitCode = 1;
}
