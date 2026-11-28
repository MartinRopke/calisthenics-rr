import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execStep, runChecks, selectSteps } from '../../scripts/lib/check-runner.mjs';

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
