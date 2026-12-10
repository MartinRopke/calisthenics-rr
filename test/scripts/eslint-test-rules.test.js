import { afterAll, beforeAll, test } from 'vitest';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const root = fileURLToPath(new URL('../..', import.meta.url));
const eslint = new ESLint({ cwd: root });

const rulesHit = async (code, filePath) => {
  const [result] = await eslint.lintText(code, { filePath: join(root, filePath) });
  return result.messages.map((m) => m.ruleId ?? m.message);
};

// WHY: the first lint loads the config and its plugins, which takes seconds on a cold CI runner.
// Paying it here keeps each test inside the per test time budget.
beforeAll(async () => {
  await eslint.lintText('export const warm = 1;\n', {
    filePath: join(root, 'test/unit/warm.test.js'),
  });
}, 30_000);

const UNIT = 'test/unit/sample.test.js';
const E2E = 'test/e2e/sample.e2e.js';
const head = "import { expect, test, vi } from 'vitest';\n";

test('a unit test needs an assertion', async () => {
  assert.ok(
    (await rulesHit(head + "test('adds', () => { add(1, 2); });\n", UNIT)).includes(
      'vitest/expect-expect'
    )
  );
});

test('node:assert counts as an assertion', async () => {
  const code = [
    "import assert from 'node:assert/strict';",
    "import { test } from 'vitest';",
    "test('adds', () => { assert.equal(1 + 2, 3); });",
    '',
  ].join('\n');
  assert.deepEqual(await rulesHit(code, UNIT), []);
});

test('bans duplicate test titles', async () => {
  const twice = "test('adds', () => { expect(1).toBe(1); });\n".repeat(2);
  assert.ok((await rulesHit(head + twice, UNIT)).includes('vitest/no-identical-title'));
});

test('bans expect inside a condition', async () => {
  const conditional = "test('adds', () => { if (x) expect(x).toBe(1); });\n";
  assert.ok((await rulesHit(head + conditional, UNIT)).includes('vitest/no-conditional-expect'));
});

test('bans expect outside a test', async () => {
  assert.ok(
    (await rulesHit(head + 'expect(1).toBe(1);\n', UNIT)).includes('vitest/no-standalone-expect')
  );
});

test('asks for the exact matcher when a weaker one is used', async () => {
  const cases = [
    ['expect(a).toEqual(b);', 'vitest/prefer-strict-equal'],
    ['expect(a).toBeTruthy();', 'vitest/prefer-strict-boolean-matchers'],
    ['expect(a.length).toBe(2);', 'vitest/prefer-to-have-length'],
    ['expect(a.includes(b)).toBe(true);', 'vitest/prefer-to-contain'],
    ['expect(a > b).toBe(true);', 'vitest/prefer-comparison-matcher'],
    ['expect(a === b).toBe(true);', 'vitest/prefer-equality-matcher'],
    ['expect(a).toStrictEqual(1);', 'vitest/prefer-to-be'],
  ];
  for (const [line, rule] of cases) {
    const hits = await rulesHit(head + `test('matches', () => { ${line} });\n`, UNIT);
    assert.ok(hits.includes(rule), `${line} should hit ${rule}, got ${hits}`);
  }
});

test('bans stored output matchers in unit tests', async () => {
  const stored = "test('renders', () => { expect(html).toMatchSnapshot(); });\n";
  assert.ok((await rulesHit(head + stored, UNIT)).includes('vitest/no-restricted-matchers'));
  const inline = "test('renders', () => { expect(html).toMatchInlineSnapshot(); });\n";
  assert.ok((await rulesHit(head + inline, UNIT)).includes('vitest/no-restricted-matchers'));
});

test('bans mocks of project modules in unit tests', async () => {
  const mock = "vi.mock('../../src/domain/logic.js');\n";
  assert.ok((await rulesHit(head + mock, UNIT)).includes('local/mock-boundaries'));
});

test('bans real timers in unit tests', async () => {
  const sleep =
    "test('waits', async () => { await new Promise((r) => setTimeout(r, 5)); expect(1).toBe(1); });\n";
  assert.ok((await rulesHit(head + sleep, UNIT)).includes('local/real-timers'));
});

test('bans fixed waits, force, networkidle, missing await and non web first assertions in e2e', async () => {
  const pw = "import { expect, test } from '@playwright/test';\n";
  const body = (line) => pw + `test('flows', async ({ page }) => { ${line} });\n`;
  const cases = [
    ['await page.waitForTimeout(500);', 'playwright/no-wait-for-timeout'],
    ["await page.click('a', { force: true });", 'playwright/no-force-option'],
    ["await page.waitForLoadState('networkidle');", 'playwright/no-networkidle'],
    ["expect(page.locator('a')).toBeVisible();", 'playwright/missing-playwright-await'],
    [
      "expect(await page.locator('a').isVisible()).toBe(true);",
      'playwright/prefer-web-first-assertions',
    ],
  ];
  for (const [line, rule] of cases) {
    const hits = await rulesHit(body(line), E2E);
    assert.ok(hits.includes(rule), `${line} should hit ${rule}, got ${hits}`);
  }
});

test('e2e tests find elements by role and text, never by a class or an id', async () => {
  const pw = "import { test } from '@playwright/test';\n";
  const body = (line) => pw + `test('flows', async ({ page }) => { ${line} });\n`;
  for (const line of [
    "await page.locator('.w-name').click();",
    'await page.locator(`#sheet ${x}`).click();',
    "await page.hover('.swap button');",
    "await page.evaluate(() => document.querySelector('details.sess'));",
  ]) {
    const hits = await rulesHit(body(line), E2E);
    assert.ok(hits.includes('no-restricted-syntax'), `${line} should be banned, got ${hits}`);
  }
  for (const line of [
    "await page.locator('iframe').click();",
    "await page.getByRole('button', { name: 'Done.' }).click();",
  ])
    assert.deepEqual(await rulesHit(body(line), E2E), [], line);
});

// WHY: component tests are .tsx, and typed linting reads them from disk through a tsconfig that
// includes them, so the sample goes in a temporary project like the TypeScript lint test.
const project = realpathSync(mkdtempSync(join(tmpdir(), 'rr-eslint-rtl-')));
afterAll(() => rmSync(project, { recursive: true, force: true }));
const typed = new ESLint({ cwd: project, overrideConfigFile: join(root, 'eslint.config.mjs') });

// WHY: the first typed lint of a .tsx builds the TypeScript program, which takes seconds on a
// cold CI runner. Paying it here keeps the test inside the per test time budget.
beforeAll(async () => {
  copyFileSync(join(root, 'tsconfig.json'), join(project, 'tsconfig.base.json'));
  const tsconfig = { extends: './tsconfig.base.json', include: ['src', 'test'] };
  writeFileSync(join(project, 'tsconfig.json'), JSON.stringify(tsconfig));
  mkdirSync(join(project, 'test', 'unit'), { recursive: true });
  const warm = join(project, 'test', 'unit', 'Warm.test.tsx');
  writeFileSync(warm, 'export const warm = <p>Hi</p>;\n');
  await typed.lintFiles([warm]);
}, 30_000);

test('component tests query by role and text, never through DOM nodes', async () => {
  const file = join(project, 'test', 'unit', 'Sample.test.tsx');
  writeFileSync(
    file,
    [
      "import { render, screen } from '@testing-library/react';",
      "import { test } from 'vitest';",
      "test('shows the title', () => {",
      '  const { container } = render(<p>Hi</p>);',
      "  container.querySelector('p');",
      "  screen.getByText('Hi').parentElement;",
      "  screen.getByTestId('title');",
      '});',
      '',
    ].join('\n')
  );
  const [result] = await typed.lintFiles([file]);
  const hits = result.messages.map((m) => m.ruleId ?? m.message);
  for (const rule of [
    'testing-library/no-container',
    'testing-library/no-node-access',
    'testing-library/no-test-id-queries',
  ])
    assert.ok(hits.includes(rule), `${rule} missing from ${hits}`);
});
