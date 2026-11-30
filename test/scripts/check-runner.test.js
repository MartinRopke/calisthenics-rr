import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  budgetFor,
  execStep,
  maxLinesFor,
  runChecks,
  selectSteps,
} from '../../scripts/lib/check-runner.ts';

const fakeExec = (results) => async (step) => results[step.name];

test('passes when every step exits with code 0', async () => {
  const steps = [{ name: 'lint' }, { name: 'unit' }];
  const exec = fakeExec({ lint: { code: 0, output: '' }, unit: { code: 0, output: 'ok' } });
  const result = await runChecks(steps, { exec });
  assert.equal(result.ok, true);
});

test('a failing step is named in the report with its first error lines only', async () => {
  const steps = [{ name: 'lint' }, { name: 'unit' }];
  const log = Array.from({ length: 50 }, (_, i) => `error line ${i + 1}`).join('\n');
  const exec = fakeExec({ lint: { code: 1, output: log }, unit: { code: 0, output: 'ok' } });
  const result = await runChecks(steps, { exec, maxLines: 3 });
  assert.equal(result.ok, false);
  assert.equal(
    result.report,
    [
      'FAIL lint',
      '  error line 1',
      '  error line 2',
      '  error line 3',
      '  ... 47 more lines',
      '',
      'check failed: lint (1 of 2 steps)',
    ].join('\n')
  );
});

test('the fast suite keeps only fast steps and the full suite keeps all', () => {
  const steps = [{ name: 'format', fast: true }, { name: 'knip' }, { name: 'unit', fast: true }];
  assert.deepEqual(
    selectSteps(steps, 'fast').map((s) => s.name),
    ['format', 'unit']
  );
  assert.deepEqual(
    selectSteps(steps, 'full').map((s) => s.name),
    ['format', 'knip', 'unit']
  );
  assert.throws(() => selectSteps(steps, 'quick'), /Unknown suite "quick"/);
});

test('a real step returns its exit code and both output streams', async () => {
  const step = {
    name: 'demo',
    command: `node -e "console.log('out'); console.error('err'); process.exit(3)"`,
  };
  const { code, output } = await execStep(step);
  assert.equal(code, 3);
  assert.match(output, /out/);
  assert.match(output, /err/);
});

test('the report leaves out color codes and test progress dots', async () => {
  const output = ['.........', '....X', '[\u001b[33mwarn\u001b[39m] src/a.js'].join('\n');
  const exec = fakeExec({ unit: { code: 1, output } });
  const result = await runChecks([{ name: 'unit' }], { exec });
  assert.equal(
    result.report,
    ['FAIL unit', '  [warn] src/a.js', '', 'check failed: unit (1 of 1 steps)'].join('\n')
  );
});

const clock =
  (...times) =>
  () =>
    times.shift();

test('a suite that passes but runs over its time budget fails', async () => {
  const exec = fakeExec({ lint: { code: 0, output: '' } });
  const now = clock(0, 15_500);
  const result = await runChecks([{ name: 'lint' }], { exec, budgetMs: 15_000, now });
  assert.deepEqual(result, {
    ok: false,
    report: 'check failed: took 15.5 s, over the 15 s budget. Make the slow step faster.',
  });
});

test('a suite within its time budget passes', async () => {
  const exec = fakeExec({ lint: { code: 0, output: '' } });
  const within = await runChecks([{ name: 'lint' }], {
    exec,
    budgetMs: 15_000,
    now: clock(0, 15_000),
  });
  assert.equal(within.ok, true);
});

test('a suite with no budget never fails on time', async () => {
  const exec = fakeExec({ lint: { code: 0, output: '' } });
  const unbounded = await runChecks([{ name: 'lint' }], { exec, now: clock(0, 600_000) });
  assert.equal(unbounded.ok, true);
});

test('the fast suite has a 15 s budget', () => {
  assert.equal(budgetFor('fast'), 15_000);
});

test('the full suite has no time budget', () => {
  assert.equal(budgetFor('full'), undefined);
});

test('on CI a failing step shows its whole output, so the log names the failure', async () => {
  const log = Array.from({ length: 50 }, (_, i) => `error line ${i + 1}`).join('\n');
  const exec = fakeExec({ unit: { code: 1, output: log } });
  const result = await runChecks([{ name: 'unit' }], {
    exec,
    maxLines: maxLinesFor({ CI: 'true' }),
  });
  assert.ok(result.report.includes('  error line 50'));
  assert.ok(!result.report.includes('more lines'));
});

test('outside CI a failing step shows its first 20 lines', () => {
  assert.equal(maxLinesFor({}), 20);
});
