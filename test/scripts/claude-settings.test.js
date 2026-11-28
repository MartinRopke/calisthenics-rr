import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const settings = JSON.parse(readFileSync(new URL('../../.claude/settings.json', import.meta.url)));
const allow = settings.permissions?.allow ?? [];
const deny = settings.permissions?.deny ?? [];

const missing = (rules, required) => required.filter((rule) => !rules.includes(rule));

test('allows the frequent safe commands without a prompt', () => {
  const required = [
    'Bash(npm run *)',
    'Bash(npm test *)',
    'Bash(git status *)',
    'Bash(git diff *)',
    'Bash(git log *)',
    'Bash(git add *)',
    'Bash(git commit *)',
    'Bash(npx playwright *)',
  ];
  assert.deepEqual(missing(allow, required), []);
});

test('denies reading or editing the history, env files and the personal reference', () => {
  const required = [
    'Read(/data/**)',
    'Edit(/data/**)',
    'Read(.env*)',
    'Edit(.env*)',
    'Read(/reference/**)',
    'Edit(/reference/**)',
  ];
  assert.deepEqual(missing(deny, required), []);
});

test('denies force pushes', () => {
  const required = ['Bash(git push --force *)', 'Bash(git push -f *)'];
  assert.deepEqual(missing(deny, required), []);
});

test('wires each hook script to its event and tool', () => {
  const wired = Object.entries(settings.hooks ?? {}).flatMap(([event, groups]) =>
    groups.flatMap((group) =>
      group.hooks.map((hook) => [event, group.matcher, hook.command].filter(Boolean).join(' '))
    )
  );
  const script = (name) => `node "$CLAUDE_PROJECT_DIR/.claude/hooks/${name}"`;
  for (const expected of [
    `PreToolUse Bash ${script('guard-bash.mjs')}`,
    `PostToolUse Edit|Write ${script('format-edited.mjs')}`,
    `UserPromptSubmit ${script('turn-snapshot.mjs')}`,
    `Stop ${script('check-on-stop.mjs')}`,
  ]) {
    assert.ok(wired.includes(expected), `missing hook: ${expected}`);
  }
});

test('keeps the enabled plugins', () => {
  assert.equal(settings.enabledPlugins?.['frontend-design@claude-plugins-official'], true);
});
