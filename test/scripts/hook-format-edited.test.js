import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { planFormat } from '../../.claude/hooks/lib/format-edited.mjs';
import { runHook } from './hook-helpers.js';

const project = '/Users/me/app';

test('formats and lints JavaScript files inside the project', () => {
  assert.deepEqual(planFormat(`${project}/src/app.js`, project), {
    file: 'src/app.js',
    prettier: true,
    eslint: true,
  });
  assert.equal(planFormat(`${project}/scripts/check.mjs`, project).eslint, true);
});

test('only formats other files', () => {
  assert.deepEqual(planFormat(`${project}/README.md`, project), {
    file: 'README.md',
    prettier: true,
    eslint: false,
  });
});

test('leaves files outside the project alone', () => {
  assert.equal(planFormat('/tmp/x.js', project), null);
  assert.equal(planFormat(`${project}-other/x.js`, project), null);
  assert.equal(planFormat(undefined, project), null);
});

const root = fileURLToPath(new URL('../../', import.meta.url));

// WHY: a temporary file inside the repo would race with the format and lint steps that
// `npm run check` runs in parallel with the tests, so the hook runs on a throwaway project.
const editInTempDir = (source) => {
  const dir = mkdtempSync(join(tmpdir(), 'hook-format-'));
  for (const name of ['eslint.config.mjs', '.prettierrc', 'package.json']) {
    copyFileSync(join(root, name), join(dir, name));
  }
  for (const name of ['node_modules', 'scripts']) {
    symlinkSync(join(root, name), join(dir, name));
  }
  const file = join(dir, 'edited.js');
  writeFileSync(file, source);
  const result = runHook(
    'format-edited.mjs',
    { hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: { file_path: file } },
    { CLAUDE_PROJECT_DIR: dir }
  );
  const after = readFileSync(file, 'utf8');
  rmSync(dir, { recursive: true, force: true });
  return { result, after };
};

test('the hook script fixes the file and exits 0 when nothing is left', () => {
  const { result, after } = editInTempDir('let a   = 1\nexport { a }\n');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(after, 'const a = 1;\nexport { a };\n');
});

test('the hook script exits 2 with the errors eslint cannot fix', () => {
  const { result } = editInTempDir('export const a = () => missingThing();\n');
  assert.equal(result.status, 2);
  assert.match(result.stderr, /no-undef/);
});
