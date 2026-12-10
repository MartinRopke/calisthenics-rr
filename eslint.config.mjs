import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';
import vitest from '@vitest/eslint-plugin';
import playwright from 'eslint-plugin-playwright';
import testingLibrary from 'eslint-plugin-testing-library';
import boundaries from 'eslint-plugin-boundaries';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import { local } from './scripts/eslint/plugin.ts';

const NON_ARROW_FUNCTION =
  'FunctionExpression:not(Property[method=true] > FunctionExpression):not(MethodDefinition > FunctionExpression)';

const RESTRICTED_SYNTAX = [
  { selector: NON_ARROW_FUNCTION, message: 'Use an arrow function (ADR 0002).' },
  { selector: 'ExportDefaultDeclaration', message: 'Use named exports only.' },
  {
    selector: "ExportSpecifier[exported.name='default']",
    message: 'Use named exports only.',
  },
];

const rules = {
  'no-var': 'error',
  'prefer-const': 'error',
  eqeqeq: 'error',
  'no-unused-vars': 'warn',
  'no-param-reassign': 'error',
  'func-style': ['error', 'expression'],
  'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX],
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

// WHY: the shell's hooks are plain .ts files in app/, and the hooks rules check them too.
const COMPONENTS = ['**/*.tsx', 'src/app/**/*.ts'];

// WHY: the React rules of ADR 0021. A missing effect dependency is a bug, so it is an error too.
const REACT_RULES = {
  ...reactHooks.configs.flat.recommended.rules,
  'react-hooks/exhaustive-deps': 'error',
  ...jsxA11y.flatConfigs.recommended.rules,
};

const UNIT_TESTS = ['test/{unit,scripts,server}/**/*.test.{js,ts,tsx}'];
const E2E_TESTS = ['test/e2e/**/*.{js,ts}'];
const COMPONENT_TESTS = ['test/**/*.test.tsx'];

// WHY: tests that verify nothing or verify loosely (ADR 0017). The suite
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

// WHY: the Playwright and DOM calls that take a CSS selector, and a selector that names a class or id.
const SELECTOR_METHODS =
  '/^(locator|querySelector|querySelectorAll|closest|matches|waitForSelector|click|dblclick|hover|fill|check|innerText|innerHTML|textContent|getAttribute|isVisible|\\$|\\$\\$|\\$eval|\\$\\$eval)$/';
const CSS_CLASS_OR_ID = '/[.#][A-Za-z_-]/';

const E2E_RULES = {
  'playwright/no-wait-for-timeout': 'error',
  'playwright/no-force-option': 'error',
  'playwright/no-networkidle': 'error',
  'playwright/missing-playwright-await': 'error',
  'playwright/prefer-web-first-assertions': 'error',
  // WHY: a class or id is styling, so a test that finds elements by one breaks when the markup is
  // renamed without any change a person would see. Role, label and visible text survive that.
  'no-restricted-syntax': [
    'error',
    ...RESTRICTED_SYNTAX,
    ...[
      `CallExpression[callee.property.name=${SELECTOR_METHODS}][arguments.0.value=${CSS_CLASS_OR_ID}]`,
      `CallExpression[callee.property.name=${SELECTOR_METHODS}][arguments.0.quasis.0.value.raw=${CSS_CLASS_OR_ID}]`,
    ].map((selector) => ({
      selector,
      message: 'Find the element by role, label or visible text, not by a class or an id.',
    })),
  ],
};

const COMPONENT_TEST_RULES = {
  'testing-library/no-container': 'error',
  'testing-library/no-node-access': 'error',
  'testing-library/no-test-id-queries': 'error',
  'testing-library/prefer-screen-queries': 'error',
};

// WHY: the modules are named after the domain and a module imports only from those on its left,
// through their index file (ADR 0018). `app` is the shell on the right of every module.
const MODULES = [
  'shared',
  'exercises',
  'progression',
  'programs',
  'workout',
  'history',
  'profiles',
];
const LAYERS = [...MODULES, 'app'];
const INDEX = 'index.{js,ts}';
const UI = 'ui.ts';

const BOUNDARY_SETTINGS = {
  'boundaries/elements': [...LAYERS.map((type) => ({ type, pattern: `src/${type}` }))],
  'boundaries/files-single-match': true,
  // WHY: the pure file rule (ADR 0018). Inside a module, every file but the index, the UI entry,
  // the storage adapter and the .tsx components is pure logic or data. The first matching category
  // wins.
  'boundaries/files': [
    { category: 'index', pattern: `src/*/${INDEX}` },
    { category: 'ui', pattern: `src/*/${UI}` },
    { category: 'component', pattern: 'src/**/*.tsx' },
    { category: 'storage', pattern: 'src/history/storage.{js,ts}' },
    { category: 'pure', pattern: `src/{${MODULES.join(',')}}/**/*.{js,ts}` },
  ],
};

// WHY: a module is reached through its index, which holds the pure files, or through its UI
// entry, which holds the components (ADR 0023).
const moduleEntries = (types) => ({ element: { types, fileInternalPath: [INDEX, UI] } });

const BOUNDARY_POLICIES = [
  { allow: { to: { module: { origin: ['external', 'core'] } } } },
  ...LAYERS.map((type, i) => ({
    from: { element: { type } },
    allow: [{ to: { element: { type } } }, { to: moduleEntries(LAYERS.slice(0, i)) }],
  })),
  {
    from: { file: { categories: 'pure' } },
    disallow: [
      { to: { module: { source: ['react', 'react-dom'] } } },
      { to: { file: { categories: 'storage' } } },
      // WHY: the components stay out of the pure files, so Node and the tests load them without
      // React (ADR 0023).
      { to: { file: { categories: ['ui', 'component'] } } },
      // WHY: the index of history/ re-exports the storage adapter, so a pure file reaches its own
      // module's files directly.
      { dependency: { relationship: { to: 'internal' } }, to: { file: { categories: 'index' } } },
    ],
    message:
      'A pure file never imports React, a component, a UI entry, the storage adapter or the index of its own module (ADR 0018, ADR 0023).',
  },
];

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
  {
    files: ['src/**/*.{js,ts,tsx}'],
    plugins: { boundaries },
    settings: BOUNDARY_SETTINGS,
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          checkAllOrigins: true,
          checkInternals: true,
          checkUnknownLocals: true,
          policies: BOUNDARY_POLICIES,
        },
      ],
    },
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
    files: COMPONENTS,
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    languageOptions: jsxA11y.flatConfigs.recommended.languageOptions,
    rules: REACT_RULES,
  },
  {
    files: [
      'test/unit/**/*.js',
      'test/server/*.js',
      'test/scripts/*.js',
      'scripts/**/*.ts',
      '.claude/hooks/**/*.ts',
      'server/**/*.ts',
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
    files: ['test/**/*.{js,ts,tsx}'],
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
    // WHY: pure data files are exempt from the size warning: their length is content, not logic.
    files: ['src/exercises/catalog.ts', 'src/exercises/videos.ts'],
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
