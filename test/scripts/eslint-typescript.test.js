import { afterAll, beforeAll, test } from 'vitest';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const root = fileURLToPath(new URL('../..', import.meta.url));

// WHY: typed linting reads each file from disk through the tsconfig, and a sample inside the
// repo would race with the format and lint steps that run in parallel. So the samples go in a
// temporary project with a copy of the tsconfig, linted with the repo's ESLint config.
const project = realpathSync(mkdtempSync(join(tmpdir(), 'rr-eslint-ts-')));
afterAll(() => rmSync(project, { recursive: true, force: true }));
copyFileSync(join(root, 'tsconfig.json'), join(project, 'tsconfig.json'));
mkdirSync(join(project, 'src'));
const eslint = new ESLint({ cwd: project, overrideConfigFile: join(root, 'eslint.config.mjs') });

// WHY: the first lint loads the config and builds the TypeScript program, which takes seconds on
// a cold CI runner. Paying it here keeps each test inside the per test time budget.
beforeAll(async () => {
  const warm = join(project, 'src', 'warm.ts');
  writeFileSync(warm, 'export const warm = 1;\n');
  await eslint.lintFiles([warm]);
}, 30_000);

let samples = 0;
const rulesHit = async (code, extension = 'ts') => {
  samples += 1;
  const file = join(project, 'src', `sample${samples}.${extension}`);
  writeFileSync(file, code);
  const [result] = await eslint.lintFiles([file]);
  return result.messages.map((m) => m.ruleId ?? m.message);
};

test('clean TypeScript passes', async () => {
  const code = 'export const double = (n: number): number => n * 2;\n';
  assert.deepEqual(await rulesHit(code), []);
  assert.deepEqual(await rulesHit(code, 'tsx'), []);
});

test('bans any, type assertions other than as const, and non-null assertions', async () => {
  assert.ok(
    (await rulesHit('export const f = (x: any): unknown => x;\n')).includes(
      '@typescript-eslint/no-explicit-any'
    )
  );
  assert.ok(
    (await rulesHit('export const f = (x: unknown): string => x as string;\n')).includes(
      '@typescript-eslint/consistent-type-assertions'
    )
  );
  assert.deepEqual(await rulesHit("export const DAYS = ['mon', 'wed'] as const;\n"), []);
  assert.ok(
    (await rulesHit('export const f = (xs: readonly number[]): number => xs[0]!;\n')).includes(
      '@typescript-eslint/no-non-null-assertion'
    )
  );
});

test('bans @ts-ignore and a @ts-expect-error without a reason', async () => {
  const ignore = '// @ts-ignore\nexport const n: number = 1;\n';
  assert.ok((await rulesHit(ignore)).includes('@typescript-eslint/ban-ts-comment'));
  const expect = '// @ts-expect-error\nexport const n: number = "1";\n';
  assert.ok((await rulesHit(expect)).includes('@typescript-eslint/ban-ts-comment'));
});

test('requires awaited promises, exhaustive switches and type-only imports', async () => {
  const floating = 'const later = async (): Promise<void> => {};\nlater();\n';
  assert.ok((await rulesHit(floating)).includes('@typescript-eslint/no-floating-promises'));
  const partial = [
    "type Side = 'left' | 'right';",
    'export const flip = (s: Side): string => {',
    '  switch (s) {',
    "    case 'left':",
    "      return 'right';",
    '  }',
    "  return 'left';",
    '};',
  ].join('\n');
  assert.ok((await rulesHit(partial)).includes('@typescript-eslint/switch-exhaustiveness-check'));
  writeFileSync(join(project, 'src', 'side.ts'), "export type Side = 'left' | 'right';\n");
  const valueImport = "import { Side } from './side.js';\nexport const f = (s: Side): Side => s;\n";
  assert.ok((await rulesHit(valueImport)).includes('@typescript-eslint/consistent-type-imports'));
});

test('keeps the project rules for TypeScript: arrow functions, named exports, WHY comments', async () => {
  const code = [
    '// Doubles a number.',
    'const double = function (n: number): number {',
    '  return n * 2;',
    '};',
    'export default double;',
  ].join('\n');
  const hits = await rulesHit(code);
  assert.ok(hits.includes('local/comments'));
  assert.equal(hits.filter((rule) => rule === 'no-restricted-syntax').length, 2);
});

test('rejects a hook called conditionally', async () => {
  const code = [
    "import { useState } from 'react';",
    'export const Box = ({ on }: { on: boolean }) => {',
    '  if (on) useState(0);',
    '  return null;',
    '};',
  ].join('\n');
  assert.ok((await rulesHit(code, 'tsx')).includes('react-hooks/rules-of-hooks'));
});

test('rejects an effect that leaves out a value it reads', async () => {
  const code = [
    "import { useEffect } from 'react';",
    'export const Title = ({ n }: { n: number }) => {',
    '  useEffect(() => {',
    '    document.title = String(n);',
    '  }, []);',
    '  return null;',
    '};',
  ].join('\n');
  assert.ok((await rulesHit(code, 'tsx')).includes('react-hooks/exhaustive-deps'));
});

test('rejects markup that a screen reader cannot use', async () => {
  const code = 'export const Photo = () => <img src="a.png" />;\n';
  assert.ok((await rulesHit(code, 'tsx')).includes('jsx-a11y/alt-text'));
});
