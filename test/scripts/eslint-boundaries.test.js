import { afterAll, describe, test } from 'vitest';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const root = fileURLToPath(new URL('../..', import.meta.url));
const eslint = new ESLint({ cwd: root });

// WHY: the samples are linted as if they sat at `filePath`, so their relative imports resolve
// against the real modules in src/ and no sample file is written.
const boundaryErrors = async (code, filePath) => {
  const [result] = await eslint.lintText(code, { filePath: join(root, filePath) });
  return result.messages
    .map((m) => m.ruleId ?? m.message)
    .filter((id) => id.startsWith('boundaries/'));
};
// WHY: typed linting reads a .ts or .tsx file from disk through the tsconfig, so those samples
// go in a temporary project with a copy of the tsconfig, linted with the repo's ESLint config.
const project = realpathSync(mkdtempSync(join(tmpdir(), 'rr-eslint-boundaries-')));
afterAll(() => rmSync(project, { recursive: true, force: true }));
copyFileSync(join(root, 'tsconfig.json'), join(project, 'tsconfig.json'));
const tsEslint = new ESLint({
  cwd: project,
  overrideConfigFile: join(root, 'eslint.config.mjs'),
  overrideConfig: { settings: { 'boundaries/root-path': project } },
});
const tsBoundaryErrors = async (code, filePath) => {
  const file = join(project, filePath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, code);
  const [result] = await tsEslint.lintFiles([file]);
  return result.messages
    .map((m) => m.ruleId ?? m.message)
    .filter((id) => id.startsWith('boundaries/') || id.startsWith('Parsing error'));
};
const importing = (from) => `import * as m from '${from}';\nexport const used = m;\n`;

describe('module order', () => {
  test('a module imports a module on its left through its index', async () => {
    assert.deepEqual(
      await boundaryErrors(importing('../exercises/index.ts'), 'src/programs/sample.js'),
      []
    );
    assert.deepEqual(
      await boundaryErrors(importing('../shared/index.ts'), 'src/history/sample.js'),
      []
    );
  });

  test('a module never imports a module on its right', async () => {
    assert.deepEqual(
      await boundaryErrors(importing('../programs/index.ts'), 'src/exercises/sample.js'),
      ['boundaries/dependencies']
    );
    assert.deepEqual(
      await boundaryErrors(importing('../history/index.ts'), 'src/workout/sample.js'),
      ['boundaries/dependencies']
    );
  });

  test('shared imports no other module', async () => {
    assert.deepEqual(
      await boundaryErrors(importing('../exercises/index.ts'), 'src/shared/sample.js'),
      ['boundaries/dependencies']
    );
  });

  test('profiles sits between history and the app', async () => {
    assert.deepEqual(
      await boundaryErrors(importing('../history/index.ts'), 'src/profiles/sample.js'),
      []
    );
    assert.deepEqual(
      await boundaryErrors(importing('../profiles/index.js'), 'src/history/sample.js'),
      ['boundaries/dependencies']
    );
  });

  test('the app imports every module through its index', async () => {
    const indexes = [
      'shared/index.ts',
      'exercises/index.ts',
      'progression/index.ts',
      'programs/index.ts',
      'workout/index.ts',
      'history/index.ts',
    ];
    for (const index of indexes) {
      assert.deepEqual(await boundaryErrors(importing(`../${index}`), 'src/app/sample.js'), []);
    }
  });

  test('no module imports the app', async () => {
    assert.deepEqual(await boundaryErrors(importing('../app/views.js'), 'src/history/sample.js'), [
      'boundaries/dependencies',
    ]);
  });
});

describe('public index', () => {
  test('another module is reached only through its index', async () => {
    assert.deepEqual(
      await boundaryErrors(importing('../exercises/levels.ts'), 'src/programs/sample.js'),
      ['boundaries/dependencies']
    );
    assert.deepEqual(
      await boundaryErrors(importing('../history/storage.js'), 'src/app/sample.js'),
      ['boundaries/dependencies']
    );
  });

  test('a component reaches another module through its UI entry', async () => {
    await tsBoundaryErrors('export const Box = 1;\n', 'src/exercises/ui.ts');
    assert.deepEqual(
      await tsBoundaryErrors(importing('../exercises/ui.ts'), 'src/programs/Sample.tsx'),
      []
    );
  });

  test('files inside a module import each other freely', async () => {
    assert.deepEqual(await boundaryErrors(importing('./rr.ts'), 'src/programs/sample.js'), []);
  });
});

describe('pure files', () => {
  test('a pure file never imports React', async () => {
    assert.deepEqual(await boundaryErrors(importing('react'), 'src/progression/sample.js'), [
      'boundaries/dependencies',
    ]);
    assert.deepEqual(
      await tsBoundaryErrors(importing('react-dom/client'), 'src/shared/sample.ts'),
      ['boundaries/dependencies']
    );
  });

  test('a pure file never imports the storage adapter', async () => {
    assert.deepEqual(await boundaryErrors(importing('./storage.js'), 'src/history/sample.js'), [
      'boundaries/dependencies',
    ]);
  });

  test('a pure file never imports the index of its own module', async () => {
    assert.deepEqual(await boundaryErrors(importing('./index.js'), 'src/history/sample.js'), [
      'boundaries/dependencies',
    ]);
  });

  test('a pure file never imports a UI entry', async () => {
    assert.deepEqual(
      await boundaryErrors(importing('../exercises/ui.ts'), 'src/programs/sample.js'),
      ['boundaries/dependencies']
    );
  });

  test('a pure file never imports a component of its own module', async () => {
    assert.deepEqual(await boundaryErrors(importing('./Video.tsx'), 'src/exercises/sample.js'), [
      'boundaries/dependencies',
    ]);
  });

  test('a component may import React', async () => {
    assert.deepEqual(await tsBoundaryErrors(importing('react'), 'src/history/sample.tsx'), []);
  });
});

test('the current source respects the boundaries', async () => {
  const results = await eslint.lintFiles(['src']);
  const errors = results.flatMap((r) =>
    r.messages
      .filter((m) => (m.ruleId ?? '').startsWith('boundaries/'))
      .map((m) => `${r.filePath}: ${m.message}`)
  );
  assert.deepEqual(errors, []);
});
