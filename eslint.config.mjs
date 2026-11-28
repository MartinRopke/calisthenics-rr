import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';
import { local } from './scripts/eslint/plugin.mjs';

const NON_ARROW_FUNCTION =
  'FunctionExpression:not(Property[method=true] > FunctionExpression):not(MethodDefinition > FunctionExpression)';

const rules = {
  'no-var': 'error',
  'prefer-const': 'error',
  eqeqeq: ['error', 'smart'],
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
    files: ['src/**/*.js'],
    languageOptions: { globals: globals.browser },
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
    // WHY: ESLint loads its config through the default export.
    files: ['eslint.config.mjs'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  prettier,
];
