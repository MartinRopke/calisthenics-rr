import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

// WHY: no YAML parser is a dependency, and these files are flat enough to read line by line.
const values = (text, key) =>
  [...text.matchAll(new RegExp(`^\\s*(?:- )?${key}: (.+)$`, 'gm'))].map((m) => m[1].trim());

const workflow = read('.github/workflows/ci.yml');

test('CI runs the same entry points as the git hooks, in order', () => {
  assert.deepEqual(values(workflow, 'run'), [
    'npm ci',
    'npm run check',
    'npx playwright install --with-deps chromium',
    'npm run test:e2e',
  ]);
});

test('CI takes Node from .nvmrc and caches npm', () => {
  assert.deepEqual(values(workflow, 'node-version-file'), ['.nvmrc']);
  assert.deepEqual(values(workflow, 'cache'), ['npm']);
});

test('CI runs on pull requests and on pushes to main, with read-only access', () => {
  assert.match(workflow, /^on:\n {2}push:\n {4}branches: \[main\]\n {2}pull_request:\n/m);
  assert.match(workflow, /^permissions:\n {2}contents: read\n/m);
});

test('CI has one job named check, the name branch protection requires', () => {
  assert.match(workflow, /^jobs:\n {2}check:\n {4}name: check\n/m);
});

test('CI uploads the screenshots only when a step fails', () => {
  const upload = workflow.slice(workflow.indexOf('actions/upload-artifact'));
  assert.match(upload, /if: failure\(\)/);
  assert.match(upload, /path: shots\//);
});

test('CI uploads the Playwright report with its traces whenever the e2e ran', () => {
  const upload = workflow.slice(workflow.indexOf('name: playwright-report'));
  assert.match(upload, /path: playwright-report\//);
  assert.match(workflow, /if: \$\{\{ !cancelled\(\) \}\}\n\s+with:\n\s+name: playwright-report/);
});

test('every action is pinned to a major version', () => {
  const uses = values(workflow, 'uses');
  assert.ok(uses.length >= 3);
  for (const action of uses) assert.match(action, /^actions\/[a-z-]+@v\d+$/);
});

test('Dependabot updates npm and GitHub Actions every week', () => {
  const dependabot = read('.github/dependabot.yml');
  assert.deepEqual(values(dependabot, 'package-ecosystem'), ['npm', 'github-actions']);
  assert.deepEqual(values(dependabot, 'interval'), ['weekly', 'weekly']);
});

const prText = read('.github/workflows/pr-text.yml');

test('the PR text workflow checks title, body, branch and commits for internal references', () => {
  assert.deepEqual(values(prText, 'run'), ['node scripts/checks/internal-refs.mjs --pull-request']);
  assert.match(prText, /types: \[opened, edited, reopened, synchronize\]/);
  assert.match(prText, /fetch-depth: 0/);
  for (const key of ['PR_TITLE', 'PR_BODY', 'PR_BRANCH', 'PR_RANGE']) {
    assert.equal(values(prText, key).length, 1, key);
  }
});

test('the PR text workflow passes PR text through env, never into the shell line', () => {
  assert.doesNotMatch(values(prText, 'run').join('\n'), /\$\{\{/);
  assert.match(prText, /^permissions:\n {2}contents: read\n/m);
});

test('the PR text workflow skips Dependabot, whose bodies quote upstream changelogs', () => {
  assert.match(prText, /if: github\.actor != 'dependabot\[bot\]'/);
});

const mutation = read('.github/workflows/mutation.yml');

test('the mutation workflow runs Stryker on pull requests and on pushes to main', () => {
  assert.match(mutation, /^on:\n {2}push:\n {4}branches: \[main\]\n {2}pull_request:\n/m);
  assert.match(mutation, /^permissions:\n {2}contents: read\n/m);
  assert.match(mutation, /^jobs:\n {2}mutation:\n {4}name: mutation\n/m);
  assert.deepEqual(values(mutation, 'run'), ['npm ci', 'npm run test:mutation -- $FULL']);
});

test('the mutation workflow keeps the incremental file in the cache, falling back to main', () => {
  assert.deepEqual(values(mutation, 'path'), ['reports/stryker-incremental.json']);
  assert.match(
    mutation,
    /restore-keys: \|\n\s+stryker-\$\{\{ github\.head_ref \|\| github\.ref_name \}\}-\n\s+stryker-main-\n/
  );
  assert.deepEqual(values(mutation, 'FULL'), [
    "${{ github.event_name == 'push' && '--force' || '' }}",
  ]);
  for (const action of values(mutation, 'uses')) assert.match(action, /^actions\/[a-z-]+@v\d+$/);
});
