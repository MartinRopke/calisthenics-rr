import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guardCommand } from '../../.claude/hooks/lib/guard-bash.mjs';
import { runHook } from './hook-helpers.js';

const project = '/Users/me/app';
const verdict = (command) => guardCommand(command, project);
const blocked = (command) => verdict(command).blocked;

test('lets ordinary commands through', () => {
  for (const command of [
    'npm run check',
    'git status',
    'git push',
    'git push -u origin ticket-10',
    'git commit -m "Explain --no-verify in the docs"',
    'git reset --soft HEAD~1',
    'ls data/',
    'cat reference/notes.md | head',
    'npm ci',
    'echo hi > out.txt',
    'cp data/x.json /tmp/x.json',
    'npm test 2>&1 | tee /tmp/out.txt',
    'grep -rn --no-verify docs',
    'echo --no-verify',
  ]) {
    assert.equal(blocked(command), false, command);
  }
});

test('blocks skipping git hooks', () => {
  for (const command of [
    'git commit --no-verify -m "x"',
    'git push --no-verify',
    'git commit -n -m "x"',
    'git commit -anm "x"',
    'git -c core.hooksPath=/dev/null commit -m "x"',
    'npm test && git commit --no-verify',
    'git merge --no-verify topic',
    'git rebase --no-verify main',
  ]) {
    assert.equal(blocked(command), true, command);
  }
  assert.match(verdict('git commit --no-verify').reason, /hooks/);
});

test('blocks force pushes in every spelling', () => {
  for (const command of [
    'git push --force',
    'git push -f origin main',
    'git push origin main --force -u',
    'git -C . push --force',
    'git push -uf origin x',
    'git push origin +main',
    'git push origin +refs/heads/x:refs/heads/x',
    'git push --mirror',
    'git push --force-with-lease',
    'git push --force-with-lease origin main',
    'git push --force-with-lease origin HEAD:master',
    'FOO=1 git push --force',
    'bash -c "git push --force"',
    "sh -c 'git push -f'",
  ]) {
    assert.equal(blocked(command), true, command);
  }
  assert.match(verdict('git push -f').reason, /force/i);
});

test('allows --force-with-lease on a named branch other than main', () => {
  assert.equal(blocked('git push --force-with-lease origin ticket-10'), false);
  assert.equal(blocked('git push --force-with-lease=ticket-10 origin ticket-10'), false);
});

test('blocks git reset --hard', () => {
  assert.equal(blocked('git reset --hard'), true);
  assert.equal(blocked('git -C /x reset --hard origin/main'), true);
  assert.match(verdict('git reset --hard').reason, /uncommitted/);
});

test('blocks writes into data/, reference/ and node_modules/', () => {
  for (const command of [
    'echo {} > data/treino.json',
    'echo x >> ./reference/a.md',
    'cat a 2> data/err.log',
    'rm -rf node_modules',
    'rm data/treino.bak.json',
    'mv a.json data/treino.json',
    'cp /tmp/x.json data/treino.json',
    'touch reference/new.md',
    'tee data/x.json < a',
    'sed -i "" s/a/b/ data/treino.json',
    `cp x ${project}/data/treino.json`,
    'mkdir -p node_modules/foo',
    'cp x data/y 2>&1',
    'cp x data/y >&2',
    'cp x data/y 2>&-',
    'cp x data/y &> /tmp/log',
    'npm test &> data/log.txt',
    'npm test &>> data/log.txt',
    'npm test >& data/log.txt',
  ]) {
    assert.equal(blocked(command), true, command);
  }
  assert.match(verdict('rm data/treino.json').reason, /history/);
  assert.match(verdict('rm -rf node_modules').reason, /npm/);
});

test('treats a heredoc body as data, not as commands', () => {
  for (const command of [
    "gh pr create --body-file - <<'EOF'\ngit push   -> pre-push\n+.claude/hooks/\ngit reset --hard\nEOF",
    'cat > /tmp/body.md <<EOF\nrm -rf data/\ngit commit --no-verify\nEOF\ngh pr create --body-file /tmp/body.md',
    'cat <<-"END"\n\tgit push --force\n\tEND',
  ]) {
    assert.equal(blocked(command), false, command);
  }
});

test('still checks the commands around a heredoc and a heredoc fed to a shell', () => {
  for (const command of [
    "cat > data/x.json <<'EOF'\n{}\nEOF",
    "cat <<'EOF'\nhello\nEOF\ngit push --force",
    "bash <<'EOF'\ngit push --force\nEOF",
    'sh -s <<EOF\nrm data/treino.json\nEOF',
  ]) {
    assert.equal(blocked(command), true, command);
  }
});

test('the hook script exits 2 with the reason for a blocked command and 0 otherwise', () => {
  const run = (command) =>
    runHook('guard-bash.mjs', {
      hook_event_name: 'PreToolUse',
      tool_name: 'Bash',
      tool_input: { command },
    });
  const denied = run('git push --force');
  assert.equal(denied.status, 2);
  assert.match(denied.stderr, /force push/i);
  assert.equal(run('git status').status, 0);
});
