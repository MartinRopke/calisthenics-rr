import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { envWithoutGit, withTempRepo } from './temp-repo.js';
import {
  checkPullRequest,
  findInternalRefs,
  findInternalRefsInBranch,
} from '../../scripts/checks/lib/internal-refs.mjs';

const lines = (text) => [...new Set(findInternalRefs(text).map((f) => f.line))];

test('plain descriptions of a change pass', () => {
  for (const text of [
    'Add the backlog CLI with ticket parsing',
    'Steps run in parallel, in steps of 5 s',
    'Start from scratch on the warmup screen',
    'Follow up on PR #4 and issue #12',
    'Write the spec for the store',
    'Co-Authored-By: Claude <noreply@anthropic.com>',
  ]) {
    assert.deepEqual(lines(text), [], text);
  }
});

test('references to the local tracker fail, with their line', () => {
  for (const text of [
    'See .scratch/rearchitecture/spec.md',
    'Merge ticket 10: Claude Code hooks',
    'Covers tickets 05, 06 and 07 in one commit',
    "Merge branch 'main' into ticket-12",
    'Closes ticket #13',
    'Done in issues/13-characterization-e2e.md',
    'As the spec.md says',
    'Rearchitecture step 0: agent setup',
  ]) {
    assert.deepEqual(lines(text), [1], text);
  }
  assert.deepEqual(lines('Title\n\nBody\nPart of step 2'), [4]);
});

test('each finding names what it matched', () => {
  assert.deepEqual(findInternalRefs('Merge ticket 10 from .scratch'), [
    { line: 1, message: 'internal reference "ticket 10"' },
    { line: 1, message: 'internal reference ".scratch"' },
  ]);
});

test('branch names fail when they name a ticket or a step', () => {
  for (const name of ['ticket-13', 'ticket_13', 'feature/ticket13', 'rearchitecture-step-0']) {
    assert.notDeepEqual(findInternalRefsInBranch(name), [], name);
  }
  for (const name of ['block-internal-references', 'git-flow-one-pr-per-run', 'main']) {
    assert.deepEqual(findInternalRefsInBranch(name), [], name);
  }
});

test('a pull request is checked in its title, body, branch and every commit', () => {
  const output = checkPullRequest({
    title: 'Ticket 13: characterization tests',
    body: 'Adds tests.\n\nSee .scratch/rearchitecture.',
    branch: 'ticket-13',
    commits: [
      { sha: 'abc1234', message: 'Add the tests' },
      { sha: 'def5678', message: "Merge branch 'main' into step-2\n" },
    ],
  });
  assert.deepEqual(output, [
    'PR title:1 internal reference "Ticket 13"',
    'PR body:3 internal reference ".scratch"',
    'branch ticket-13: internal reference "ticket 13"',
    'commit def5678:1 internal reference "step-2"',
  ]);
});

test('a clean pull request gives no output', () => {
  const output = checkPullRequest({
    title: 'Block internal references',
    body: '',
    branch: 'block-internal-references',
    commits: [{ sha: 'abc1234', message: 'Add a check' }],
  });
  assert.deepEqual(output, []);
});

const script = fileURLToPath(new URL('../../scripts/checks/internal-refs.mjs', import.meta.url));

const runPullRequestCheck = (t, messages, env) => {
  const { dir, git, commitAll } = withTempRepo(t);
  messages.forEach((message, i) => {
    writeFileSync(join(dir, `f${i}.txt`), message);
    commitAll(message);
  });
  const base = git('rev-list', '--max-parents=0', 'HEAD').trim();
  return spawnSync(process.execPath, [script, '--pull-request'], {
    cwd: dir,
    encoding: 'utf8',
    env: envWithoutGit({
      PR_TITLE: 'Add tests',
      PR_BODY: '',
      PR_BRANCH: 'add-tests',
      PR_RANGE: `${base}..HEAD`,
      ...env,
    }),
  });
};

test('the CLI checks every commit message in the pull request range', (t) => {
  const run = runPullRequestCheck(t, ['init', 'Add tests', 'Merge ticket 10: hooks\n\nBody']);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /^commit [0-9a-f]+:1 internal reference "ticket 10"$/m);
  assert.doesNotMatch(run.stderr, /init/);
});

test('the CLI passes a clean pull request and reads its title from env', (t) => {
  assert.equal(runPullRequestCheck(t, ['init', 'Add tests']).status, 0);
  const run = runPullRequestCheck(t, ['init', 'Add tests'], { PR_TITLE: 'Step 2 screens' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /PR title:1 internal reference "Step 2"/);
});
