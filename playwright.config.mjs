import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'test/e2e',
  testMatch: '*.e2e.js',
  // WHY: some flows wait on real timers (beeps, pause), so one test at a time keeps them exact.
  workers: 1,
  timeout: 180_000,
  forbidOnly: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { trace: 'retain-on-failure' },
  // WHY: font rendering differs between macOS and the Linux CI, and the baselines are taken on
  // Martin's Mac, so only macOS compares them. Every other assertion runs everywhere.
  ignoreSnapshots: process.platform !== 'darwin',
  snapshotPathTemplate: '{testDir}/baselines/{arg}{-platform}{ext}',
});
