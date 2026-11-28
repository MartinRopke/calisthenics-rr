import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runTextCheck } from '../../scripts/checks/lib/text-check.mjs';
import { COMMIT_MESSAGE } from '../../scripts/checks/lib/prose.mjs';
import { checkedFiles } from '../../scripts/checks/lib/versioned-files.mjs';

const findBad = (text, path) =>
  text
    .split('\n')
    .flatMap((line, i) =>
      line.includes('bad') ? [{ line: i + 1, message: `bad in ${path}` }] : []
    );

const files = { 'a.md': 'ok\nbad', 'b.js': 'ok', 'msg.txt': 'bad title' };
const io = { listFiles: () => ['a.md', 'b.js'], readFile: (path) => files[path] };

test('with no arguments, every versioned file is checked and each finding is one line', () => {
  const result = runTextCheck(findBad, [], io);
  assert.deepEqual(result, { code: 1, output: ['a.md:2 bad in a.md'] });
});

test('passes with code 0 and no output when nothing is found', () => {
  const result = runTextCheck(findBad, [], { ...io, listFiles: () => ['b.js'] });
  assert.deepEqual(result, { code: 0, output: [] });
});

test('named files are checked instead of the versioned ones', () => {
  const result = runTextCheck(findBad, ['b.js'], io);
  assert.equal(result.code, 0);
});

test('--message-file checks a commit message as prose', () => {
  const result = runTextCheck(findBad, ['--message-file', 'msg.txt'], io);
  assert.deepEqual(result, { code: 1, output: [`msg.txt:1 bad in ${COMMIT_MESSAGE}`] });
});

test('lockfiles and binary files are not checked', () => {
  const paths = ['package-lock.json', 'src/app.js', 'shots/home.png', 'font.woff2', 'README.md'];
  assert.deepEqual(checkedFiles(paths), ['src/app.js', 'README.md']);
});
