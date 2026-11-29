import { defineConfig } from 'vitest/config';

// WHY: a project per test folder gives each its own time budget (rearchitecture spec, Test
// quality): unit tests are pure and must stay fast, while script and server tests spawn processes.
const folder = (name, testTimeout) => ({
  extends: true,
  test: { name, include: [`test/${name}/**/*.test.{js,ts,tsx}`], testTimeout },
});

export default defineConfig({
  test: {
    // WHY: vite.config.mjs roots the app at src/, but the tests live in test/ (ADR 0010).
    root: import.meta.dirname,
    // WHY: a test that passes only on a retry is flaky, and a flaky test is a failure.
    retry: 0,
    projects: [folder('unit', 200), folder('scripts', 5000), folder('server', 5000)],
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
