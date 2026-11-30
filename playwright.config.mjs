import { defineConfig } from '@playwright/test';

// WHY: the budgets of ADR 0017. A test that passes only on a retry is flaky, and a flaky test is
// a failure. The suite budget applies in CI, where nothing else runs.
export const e2eConfig = (env) => ({
  testDir: 'test/e2e',
  testMatch: '*.e2e.js',
  // WHY: some flows wait on real timers (the countdown beeps, the video fallback), so locally one
  // test at a time keeps them exact. CI runs two on its four cores to keep the suite inside its
  // budget; failOnFlakyTests catches a timer that loses its precision there.
  workers: env.CI ? 2 : 1,
  timeout: 30_000,
  globalTimeout: env.CI ? 240_000 : 0,
  retries: 0,
  failOnFlakyTests: true,
  forbidOnly: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { trace: 'retain-on-failure' },
  // WHY: font rendering differs between macOS and the Linux CI, and the baselines are taken on
  // Martin's Mac, so only macOS compares them. Every other assertion runs everywhere.
  ignoreSnapshots: process.platform !== 'darwin',
  snapshotPathTemplate: '{testDir}/baselines/{arg}{-platform}{ext}',
});

export default defineConfig(e2eConfig(process.env));
