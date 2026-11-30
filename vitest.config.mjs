import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// WHY: a project per test folder gives each its own time budget (ADR 0017): unit tests are pure
// and must stay fast, while script and server tests spawn processes.
const testProject = (name, testTimeout, include = [`test/${name}/**/*.test.{js,ts}`]) => ({
  extends: true,
  test: { name, include, testTimeout },
});

// WHY: component tests render React into jsdom, a browser stand in, while every other test runs
// in plain Node.
const componentProject = (testTimeout) => ({
  extends: true,
  test: {
    name: 'components',
    include: ['test/unit/**/*.test.tsx'],
    environment: 'jsdom',
    setupFiles: ['test/unit/setup-components.ts'],
    testTimeout,
  },
});

// WHY: a CI runner is slower and cold, so the first test of a file there also pays for loading
// modules (and Stryker adds coverage instrumentation). The strict budgets still hold locally,
// where the pre-commit and pre-push hooks run them.
const CI_FACTOR = 5;

export const projectsFor = (env) => {
  const factor = env.CI ? CI_FACTOR : 1;
  return [
    testProject('unit', 200 * factor),
    componentProject(200 * factor),
    testProject('scripts', 5000 * factor),
    testProject('server', 5000 * factor),
  ];
};

export default defineConfig({
  plugins: [react()],
  test: {
    // WHY: vite.config.mjs roots the app at src/, but the tests live in test/ (ADR 0010).
    root: import.meta.dirname,
    // WHY: a test that passes only on a retry is flaky, and a flaky test is a failure.
    retry: 0,
    projects: projectsFor(process.env),
    coverage: {
      provider: 'v8',
      // WHY: the gate covers pure modules only (ADR 0016), so it
      // starts with no files and bites as each module converts to TypeScript.
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.d.ts'],
      thresholds: { lines: 90, branches: 90 },
      reporter: ['text-summary'],
    },
  },
});
