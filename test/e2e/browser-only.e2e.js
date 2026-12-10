import { expect, test } from '@playwright/test';
import { prescribe } from '../../src/progression/index.ts';
import { finishWorkout } from '../../src/workout/index.ts';
import { applyFinish, backupText, defaultState } from '../../src/history/index.ts';
import {
  collectErrors,
  launchBrowser,
  newMobileContext,
  openApp,
  openTab,
  reloadApp,
  startServer,
} from './helpers.js';

// WHY: a backup with one squat workout on Monday 2026-11-30, which the history lists as 30/11.
const oneWorkout = () => {
  const s = defaultState();
  const p = prescribe(s, 'squat');
  const logged = { squat: { levelId: p.level.id, sets: [5, 5, 5], targets: p.targets } };
  return backupText(
    applyFinish(s, finishWorkout(s, { startedAt: 1, logged, warmDone: 4 }, '2026-11-30', 0))
  );
};

test.describe('without a server file', () => {
  let server, browser;
  test.beforeAll(async () => {
    server = await startServer();
    browser = await launchBrowser();
  });
  test.afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  test('keeps an imported history in this browser after a reload', async () => {
    const ctx = await newMobileContext(browser);
    await ctx.route('**/api/state', (r) => r.fulfill({ status: 404, body: 'not found' }));
    const page = await ctx.newPage();
    const errors = [];
    // WHY: the 404 is the faked missing /api/state.
    collectErrors(page, errors, ['status of 404']);
    await openApp(page, server.url);

    await openTab(page, 'Settings');
    await expect(
      page.getByText('No server file here: your data stays only in this browser.')
    ).toBeVisible();
    await page.getByRole('textbox', { name: 'Backup data' }).fill(oneWorkout());
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await expect(page.getByText('1 workout imported')).toBeVisible();

    await reloadApp(page);
    await openTab(page, 'Progress');
    await page.getByRole('button', { name: 'History', exact: true }).click();
    await expect(page.getByText('30/11', { exact: true }).first()).toBeVisible();
    await ctx.close();
    expect(errors).toStrictEqual([]);
  });
});
