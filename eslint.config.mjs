import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';
import vitest from '@vitest/eslint-plugin';
import playwright from 'eslint-plugin-playwright';
import testingLibrary from 'eslint-plugin-testing-library';
import { local } from './scripts/eslint/plugin.mjs';

const NON_ARROW_FUNCTION =
  'FunctionExpression:not(Property[method=true] > FunctionExpression):not(MethodDefinition > FunctionExpression)';

const rules = {
  'no-var': 'error',
  'prefer-const': 'error',
  eqeqeq: 'error',
  'no-unused-vars': 'warn',
  'no-param-reassign': 'error',
  'func-style': ['error', 'expression'],
  'no-restricted-syntax': [
    'error',
    { selector: NON_ARROW_FUNCTION, message: 'Use an arrow function (ADR 0002).' },
    { selector: 'ExportDefaultDeclaration', message: 'Use named exports only.' },
    {
      selector: "ExportSpecifier[exported.name='default']",
      message: 'Use named exports only.',
    },
  ],
  'max-lines': ['warn', 400],
  complexity: 'warn',
  'local/comments': 'error',
};

const TS_FILES = ['**/*.ts', '**/*.tsx'];

// WHY: the bans of ADR 0016, on top of strictTypeChecked.
const TS_RULES = {
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  '@typescript-eslint/no-non-null-assertion': 'error',
  '@typescript-eslint/ban-ts-comment': [
    'error',
    {
      'ts-ignore': true,
      'ts-nocheck': true,
      'ts-check': false,
      'ts-expect-error': 'allow-with-description',
    },
  ],
  '@typescript-eslint/no-floating-promises': 'error',
  '@typescript-eslint/switch-exhaustiveness-check': 'error',
  '@typescript-eslint/consistent-type-imports': 'error',
};

const UNIT_TESTS = ['test/{unit,scripts,server}/**/*.test.{js,ts,tsx}'];
const E2E_TESTS = ['test/e2e/**/*.{js,ts}'];
const COMPONENT_TESTS = ['test/**/*.test.tsx'];

// WHY: tests that verify nothing or verify loosely (rearchitecture spec, Test quality). The suite
// asserts with node:assert as well as expect, so both count as an assertion.
const UNIT_TEST_RULES = {
  'vitest/expect-expect': [
    'error',
    { assertFunctionNames: ['expect', 'expect.*', 'assert', 'assert.*'] },
  ],
  'vitest/no-identical-title': 'error',
  'vitest/no-conditional-expect': 'error',
  'vitest/no-standalone-expect': 'error',
  'vitest/valid-expect': 'error',
  'vitest/prefer-strict-equal': 'error',
  'vitest/prefer-strict-boolean-matchers': 'error',
  'vitest/prefer-to-be': 'error',
  'vitest/prefer-to-have-length': 'error',
  'vitest/prefer-to-contain': 'error',
  'vitest/prefer-comparison-matcher': 'error',
  'vitest/prefer-equality-matcher': 'error',
  'vitest/no-restricted-matchers': [
    'error',
    {
      toMatchSnapshot: 'Assert the exact value instead of a recorded copy.',
      toMatchInlineSnapshot: 'Assert the exact value instead of a recorded copy.',
      toMatchFileSnapshot: 'Assert the exact value instead of a recorded copy.',
      toThrowErrorMatchingSnapshot: 'Assert the exact error instead of a recorded copy.',
      toThrowErrorMatchingInlineSnapshot: 'Assert the exact error instead of a recorded copy.',
    },
  ],
  'local/mock-boundaries': 'error',
  'local/real-timers': 'error',
};

const E2E_RULES = {
  'playwright/no-wait-for-timeout': 'error',
  'playwright/no-force-option': 'error',
  'playwright/no-networkidle': 'error',
  'playwright/missing-playwright-await': 'error',
  'playwright/prefer-web-first-assertions': 'error',
};

const COMPONENT_TEST_RULES = {
  'testing-library/no-container': 'error',
  'testing-library/no-node-access': 'error',
  'testing-library/no-test-id-queries': 'error',
  'testing-library/prefer-screen-queries': 'error',
};

export default [
  {
    ignores: [
      '.claude/worktrees/',
      'scripts/personal/',
      'node_modules/',
      'reference/',
      'shots/',
      'data/',
      'docs/',
      'dist/',
      'coverage/',
      'playwright-report/',
      'test-results/',
      'reports/',
      '.stryker-tmp/',
    ],
  },
  js.configs.recommended,
  {
    plugins: { local },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    languageOptions: { sourceType: 'module' },
    rules,
  },
  {
    files: ['src/**/*.{js,ts,tsx}'],
    languageOptions: { globals: globals.browser },
  },
  ...tseslint.configs.strictTypeChecked.map((config) => ({ ...config, files: TS_FILES })),
  {
    files: TS_FILES,
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: TS_RULES,
  },
  {
    files: [
      'test/unit/**/*.js',
      'test/server/*.js',
      'test/scripts/*.js',
      'scripts/**/*.mjs',
      '.claude/hooks/**/*.mjs',
      'server.mjs',
      'eslint.config.mjs',
      'vite.config.mjs',
      'vitest.config.mjs',
      'playwright.config.mjs',
      'stryker.config.mjs',
    ],
    languageOptions: { globals: globals.node },
  },
  {
    // WHY: e2e scripts run in Node, but their page.evaluate callbacks run in the browser.
    files: ['test/e2e/*.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ['test/**/*.js'],
    rules: { 'local/test-focus': 'error' },
  },
  { files: UNIT_TESTS, plugins: { vitest }, rules: UNIT_TEST_RULES },
  { files: E2E_TESTS, plugins: { playwright }, rules: E2E_RULES },
  {
    files: COMPONENT_TESTS,
    plugins: { 'testing-library': testingLibrary },
    rules: COMPONENT_TEST_RULES,
  },
  {
    // WHY: pure data files are exempt from the size warning (rearchitecture spec, Code conventions).
    files: ['src/domain/data.js', 'src/domain/videos.js'],
    rules: { 'max-lines': 'off' },
  },
  {
    // WHY: ESLint, Vite, Vitest, Playwright and Stryker load their config through the default export.
    files: [
      'eslint.config.mjs',
      'vite.config.mjs',
      'vitest.config.mjs',
      'playwright.config.mjs',
      'stryker.config.mjs',
    ],
    rules: { 'no-restricted-syntax': 'off' },
  },
  prettier,
];
