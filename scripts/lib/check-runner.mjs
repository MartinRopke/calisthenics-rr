import { spawn } from 'node:child_process';

export const execStep = (step) =>
  new Promise((resolve) => {
    const child = spawn(step.command, { shell: true, env: { ...process.env, FORCE_COLOR: '0' } });
    let output = '';
    const collect = (chunk) => (output += chunk);
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('error', (err) => resolve({ code: 1, output: `${output}${err.message}` }));
    child.on('close', (code) => resolve({ code: code ?? 1, output }));
  });

// eslint-disable-next-line no-control-regex -- WHY: matching the ESC character is the point.
const ANSI = /\u001b\[[0-9;]*m/g;
const PROGRESS = /^[.X]+$/;

const firstLines = (output, maxLines) => {
  const lines = output
    .replace(ANSI, '')
    .split('\n')
    .filter((line) => line.trim() !== '' && !PROGRESS.test(line.trim()));
  const shown = lines.slice(0, maxLines).map((line) => `  ${line}`);
  const hidden = lines.length - maxLines;
  return hidden > 0 ? [...shown, `  ... ${hidden} more lines`] : shown;
};

const SUITES = {
  fast: (step) => step.fast === true,
  full: () => true,
};

export const selectSteps = (steps, suite) => {
  const keep = SUITES[suite];
  if (!keep) throw new Error(`Unknown suite "${suite}". Use: ${Object.keys(SUITES).join(', ')}.`);
  return steps.filter(keep);
};

// WHY: check:fast runs at every commit and every Stop, so it fails when it grows past 15 s
// (rearchitecture spec, Test quality).
const BUDGETS_MS = { fast: 15_000 };

export const budgetFor = (suite) => BUDGETS_MS[suite];

const overBudget = (elapsedMs, budgetMs) => {
  const seconds = (ms) => Number((ms / 1000).toFixed(1));
  return `check failed: took ${seconds(elapsedMs)} s, over the ${seconds(budgetMs)} s budget. Make the slow step faster.`;
};

export const runChecks = async (steps, { exec, maxLines = 20, budgetMs, now = Date.now }) => {
  const started = now();
  const results = await Promise.all(steps.map(exec));
  const elapsedMs = now() - started;
  const failed = steps
    .map((step, i) => ({ name: step.name, ...results[i] }))
    .filter((r) => r.code !== 0);
  if (failed.length === 0) {
    if (budgetMs !== undefined && elapsedMs > budgetMs)
      return { ok: false, report: overBudget(elapsedMs, budgetMs) };
    return { ok: true };
  }
  const blocks = failed.flatMap((f) => [`FAIL ${f.name}`, ...firstLines(f.output, maxLines), '']);
  const names = failed.map((f) => f.name).join(', ');
  const summary = `check failed: ${names} (${failed.length} of ${steps.length} steps)`;
  return { ok: false, report: [...blocks, summary].join('\n') };
};
