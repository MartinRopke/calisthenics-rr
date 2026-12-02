import { test } from 'vitest';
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

test('denies reading or editing env files, and editing the personal reference', () => {
  const required = ['Read(.env*)', 'Edit(.env*)', 'Edit(/reference/**)'];
  assert.deepEqual(missing(deny, required), []);
});

test('lets Claude read and edit the history to fix it', () => {
  assert.ok(!deny.includes('Read(/data/**)'));
  assert.ok(!deny.includes('Edit(/data/**)'));
});

test('lets Claude read the personal reference', () => {
  assert.ok(!deny.includes('Read(/reference/**)'));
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
    `PreToolUse Bash ${script('guard-bash.ts')}`,
    `PostToolUse Edit|Write ${script('format-edited.ts')}`,
    `UserPromptSubmit ${script('turn-start.ts')}`,
    `Stop ${script('check-on-stop.ts')}`,
  ]) {
    assert.ok(wired.includes(expected), `missing hook: ${expected}`);
  }
});

test('keeps the enabled plugins', () => {
  assert.equal(settings.enabledPlugins?.['frontend-design@claude-plugins-official'], true);
});
