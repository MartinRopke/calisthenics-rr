// WHY: mutation testing covers the pure TypeScript modules, like the coverage gate (ADR 0016).
// Coverage says a line ran; a surviving mutant says no assertion cares about it. The dictionary is
// left out: it is text, which the component tests and the e2e read, not logic.
export default {
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.config.mjs', dir: 'test/unit' },
  mutate: ['src/**/*.ts', '!src/**/*.d.ts', '!src/shared/dictionary.ts'],
  coverageAnalysis: 'perTest',
  thresholds: { high: 90, low: 80, break: 80 },
  // WHY: pull requests reuse the results of the last run, kept in this file by the CI cache, and
  // test only the mutants their changes touch.
  incremental: true,
  incrementalFile: 'reports/stryker-incremental.json',
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  tempDirName: '.stryker-tmp',
};
