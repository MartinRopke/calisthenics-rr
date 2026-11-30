import { delimiter, join } from 'node:path';
import { budgetFor, execStep, maxLinesFor, runChecks, selectSteps } from './lib/check-runner.ts';
import { STEPS } from './check-steps.ts';

const suite = process.argv[2] ?? 'full';
const steps = selectSteps(STEPS, suite);
process.env.PATH = [join(process.cwd(), 'node_modules', '.bin'), process.env.PATH].join(delimiter);

const started = Date.now();
const result = await runChecks(steps, {
  exec: execStep,
  maxLines: maxLinesFor(process.env),
  budgetMs: budgetFor(suite),
});
const seconds = ((Date.now() - started) / 1000).toFixed(1);

if (result.ok) {
  console.log(`check ${suite} passed: ${steps.map((s) => s.name).join(', ')} (${seconds} s)`);
} else {
  console.error(result.report);
  process.exitCode = 1;
}
