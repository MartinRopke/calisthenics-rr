import assert from 'node:assert/strict';
import { expect, test } from '@playwright/test';
import {
  collectErrors,
  launchBrowser,
  newMobileContext,
  openApp,
  reloadApp,
  settle,
  shot,
  startServer,
} from './helpers.js';

test.describe('settings, draft and backup', () => {
  let server, browser;
  const errors = [];
  let backup;

  test.beforeAll(async () => {
    server = await startServer();
    browser = await launchBrowser();
  });
  test.afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  const newPage = async ({ nodb = false, dark = false } = {}) => {
    const ctx = await newMobileContext(browser, { colorScheme: dark ? 'dark' : 'light' });
    if (nodb) {
      await ctx.route('**/api/state', (r) => r.fulfill({ status: 404, body: 'not found' }));
    }
    const pg = await ctx.newPage();
    // WHY: the 404 is the faked missing /api/state
    collectErrors(pg, errors, ['status of 404']);
    await openApp(pg, server.url);
    return { ctx, pg };
  };

  test('1) with bar: pull-up, timed hold, skip, leave and continue', async () => {
    const { ctx, pg } = await newPage();
    const ok = (cond, name) => assert.ok(cond, name);
    const text = (sel) => pg.innerText(sel);
    const count = (sel) => pg.locator(sel).count();

    await pg
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Settings', exact: true })
      .click();
    const bar = pg.getByRole('switch', { name: 'I have a pull-up bar' });
    await bar.click();
    ok((await bar.getAttribute('aria-checked')) === 'true', 'bar toggle switches on');
    await pg
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Today', exact: true })
      .click();
    ok((await text('#app')).includes('Scapular pulls'), 'pull-up shows up with the bar');
    await pg.getByRole('button', { name: 'Start workout', exact: true }).click();
    await pg.click('[data-act=w-begin]');
    ok((await text('.w-name')).includes('Scapular pulls'), 'first exercise is pull-up');
    await pg.click('[data-act=w-skip]');
    ok((await text('.w-name')).includes('Squat'), 'skipping goes to the squat');
    await pg.click('[data-act=w-info]');
    await expect(pg.locator('#sheet'), 'sheet opens in workout').toContainText('How to');
    await settle(pg);
    await pg.click('.ladder button >> nth=2');
    await settle(pg);
    await pg.click('.sheet [data-act=sheet-close] >> nth=-1');
    ok((await text('.w-name')).includes('Split'), 'level switch in workout');
    ok((await text('.w-body')).includes('per side'), 'per side shows up');
    await pg.click('[data-act=w-log][data-hit="1"]');
    await pg.click('[data-act=w-log][data-hit="1"]'); // WHY: the left side finishes the set.
    await pg.click('[data-act=w-rest-skip]');
    await pg.click('[data-act=w-skip]');
    await pg.click('[data-act=w-exit]');
    const sheet = pg.locator('#sheet');
    await expect(sheet, 'leave menu shows options').toContainText('Save and finish');
    await expect(sheet, 'leave menu shows options').toContainText('continue later');
    await settle(pg);
    await pg.click('[data-act=w-leave]');
    await expect(pg.locator('#app'), 'back on Today with draft').toContainText('Continue workout');
    await settle(pg);
    await shot(pg, '10-draft');
    await pg.getByRole('button', { name: 'Continue workout', exact: true }).click();
    await expect(pg.locator('.overlay'), 'resume returns to workout').toHaveCount(1);
    for (let i = 0; i < 40; i++) {
      if (await count('#holdTime')) break; // WHY: a hold starts its own timer on arrival
      if (await count('[data-act=w-log][data-hit="1"]'))
        await pg.click('[data-act=w-log][data-hit="1"]');
      if (await count('[data-act=w-rest-skip]')) await pg.click('[data-act=w-rest-skip]');
    }
    ok((await count('#holdTime')) === 1, 'reached a hold');
    await shot(pg, '11-hold');
    // WHY: after the 3 s lead-in the hold counts in seconds.
    await expect(pg.locator('#holdTime'), 'timer counts').toHaveText(/^\d+ s/);
    await pg.click('[data-act=w-log][data-hit="0"]'); // WHY: "Stop, missed" logs the set and moves on
    await expect(
      pg.locator('[data-act=w-rest-skip], #holdTime'),
      'moves on after a missed hold'
    ).toHaveCount(1);
    await pg.click('[data-act=w-exit]');
    await pg.click('[data-act=w-finish]');
    await expect(pg.locator('.overlay'), 'summary shows on save').toContainText('Workout complete');
    await settle(pg);
    await shot(pg, '12-partial-summary', { fullPage: true });
    await pg.click('[data-act=w-close]');
    ok(
      (await count('role=button[name="Continue workout"s]')) === 0,
      'draft is gone after finishing'
    );
    await pg
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Progress', exact: true })
      .click();
    await pg.click('.gcard .bar >> nth=0');
    ok(
      (await pg.locator('.gcard .chart-cap').first().innerText()) !== '',
      'tapping a bar shows caption'
    );
    await pg.getByRole('button', { name: 'History', exact: true }).click();
    ok((await count('details.sess')) === 1, 'history lists the workout');
    await pg.click('details.sess summary');
    await shot(pg, '13-history', { fullPage: true });
    await pg
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Settings', exact: true })
      .click();
    backup = await pg.getByRole('textbox', { name: 'Backup data' }).inputValue();
    ok(backup.includes('"sessions":[{'), 'backup has sessions');
    await ctx.close();
  });

  test('2) no server state (api/state 404): localStorage and backup import', async () => {
    assert.ok(backup, 'scenario 1 must run first');
    const { ctx, pg } = await newPage({ nodb: true });
    const ok = (cond, name) => assert.ok(cond, name);
    const count = (sel) => pg.locator(sel).count();
    const openHistory = async () => {
      await pg
        .getByRole('navigation', { name: 'Sections' })
        .getByRole('button', { name: 'Progress', exact: true })
        .click();
      await pg.getByRole('button', { name: 'History', exact: true }).click();
    };

    await pg
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Settings', exact: true })
      .click();
    ok((await pg.innerText('.page-head')).includes('in this browser'), 'local mode notice');
    await pg.getByRole('textbox', { name: 'Backup data' }).fill(backup);
    await pg.getByRole('button', { name: 'Import', exact: true }).click();
    await settle(pg);
    await openHistory();
    ok((await count('details.sess')) === 1, 'import restores history');
    await reloadApp(pg);
    await openHistory();
    ok((await count('details.sess')) === 1, 'local mode persists after reload');
    await pg
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Settings', exact: true })
      .click();
    await pg.getByRole('textbox', { name: 'Backup data' }).fill('junk');
    await pg.getByRole('button', { name: 'Import', exact: true }).click();
    ok((await pg.innerText('#toast')).includes('Invalid'), 'invalid backup warns');
    await pg.getByRole('button', { name: 'Delete everything', exact: true }).click();
    await pg.click('[data-act=reset-do]');
    await settle(pg);
    await openHistory();
    ok((await count('details.sess')) === 0, 'clear all resets');
    await ctx.close();
  });

  test('3) dark theme', async () => {
    const { ctx, pg } = await newPage({ dark: true });
    await shot(pg, '14-dark');
    // WHY: the first test saved a workout today on this server, so Today offers to repeat it.
    await pg.getByRole('button', { name: /^(Start|Repeat) workout$/ }).click();
    await pg.click('[data-act=w-begin]');
    await shot(pg, '15-dark-set');
    await ctx.close();
  });

  test('keeps the keyboard on the rest stepper after each press', async () => {
    const { ctx, pg } = await newPage();
    await pg
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Settings', exact: true })
      .click();
    const plus = pg.getByRole('button', { name: 'Increase rest for strength' });
    await plus.focus();
    await pg.keyboard.press('Enter');
    await pg.keyboard.press('Enter');
    await expect(pg.getByText('120 s', { exact: true })).toBeVisible();
    await expect(plus).toBeFocused();
    await ctx.close();
  });

  test('no console or page errors', () => {
    assert.deepEqual(errors, []);
  });
});
