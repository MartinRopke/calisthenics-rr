import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // WHY: vite.config.mjs roots the app at src/, but the tests live in test/ (ADR 0010).
    root: import.meta.dirname,
    include: ['test/{unit,scripts,server}/**/*.test.{js,ts,tsx}'],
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
