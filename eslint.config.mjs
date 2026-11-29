import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';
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
  {
    // WHY: pure data files are exempt from the size warning (rearchitecture spec, Code conventions).
    files: ['src/domain/data.js', 'src/domain/videos.js'],
    rules: { 'max-lines': 'off' },
  },
  {
    // WHY: ESLint, Vite, Vitest and Playwright load their config through the default export.
    files: ['eslint.config.mjs', 'vite.config.mjs', 'vitest.config.mjs', 'playwright.config.mjs'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  prettier,
];
