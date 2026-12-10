import assert from 'node:assert/strict';
import { expect, test } from '@playwright/test';
import {
  HIT,
  LOG_SET,
  REST_SKIP,
  collectErrors,
  launchBrowser,
  newMobileContext,
  openApp,
  openTab,
  reloadApp,
  settle,
  shot,
  startServer,
} from './helpers.js';

test.describe('full workout', () => {
  let server, browser;
  test.beforeAll(async () => {
    server = await startServer();
    browser = await launchBrowser();
  });
  test.afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  test('runs a whole workout and keeps the history on the server', async () => {
    // WHY: 24 sets, each clicked only once its button has risen back after the press before.
    test.setTimeout(60_000);
    const errors = [];
    const ctx = await newMobileContext(browser);
    const page = await ctx.newPage();
    collectErrors(page, errors);
    const text = (sel) => page.locator(sel).innerText();
    const count = (sel) => page.locator(sel).count();

    await openApp(page, server.url);
    await shot(page, '01-today', { fullPage: true });

    await page.getByRole('button', { name: /^Diamond push-up/ }).click();
    await settle(page);
    await shot(page, '02-sheet');
    await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();

    await openTab(page, 'Settings');
    await shot(page, '03-settings', { fullPage: true });
    await openTab(page, 'Today');

    await page.getByRole('button', { name: 'Start workout', exact: true }).click();
    await settle(page);
    await shot(page, '04-warmup');
    assert.equal(await count('.vid-box iframe'), 1);
    await shot(page, '04-warmup');
    for (let i = 0; i < 3; i++)
      await page.getByRole('button', { name: 'Done', exact: true }).click();
    assert.ok((await text('.w-name')).includes('Deadbugs'));
    // WHY: moving onto a timed item starts its count by itself, with 10 s to get into position
    // before the 3, 2, 1. The characterization spec runs the clock through to the timer, so this
    // flow does not wait for it in real time.
    await expect(page.locator('#warmTime')).toHaveText(/^1[0-3]$/);
    await shot(page, '04b-warmup-timer');
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    assert.ok((await text('.w-name')).includes('Squat sky reaches'));
    await page.getByRole('button', { name: 'Skip this item', exact: true }).click();
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await settle(page);
    await shot(page, '05-set');

    let steps = 0;
    let shotRest = false;
    for (;;) {
      if ((await count(LOG_SET)) === 0) break;
      // WHY: a running hold only offers "Stop, missed", which also logs the set.
      await page.locator((await count(HIT)) ? HIT : LOG_SET).click();
      steps++;
      if (await count('#restTime')) {
        if (!shotRest) {
          assert.equal(await count('.vid-keep .vid-box iframe'), 1);
          await shot(page, '06-rest');
          shotRest = true;
          const src = await page.locator('.vid-keep iframe').getAttribute('src');
          assert.ok(src.includes('youtube-nocookie.com/embed/'), src);
          // WHY: the video must survive the rest timer redrawing the screen.
          const shown = await text('#restTime');
          await expect(page.locator('#restTime')).not.toHaveText(shown);
          await expect(page.locator('.vid-keep iframe')).toHaveCount(1);
          await shot(page, '06b-rest-video');
        }
        await page.locator(REST_SKIP).click();
      }
      if (steps > 60) break;
    }
    await expect(page.locator('.overlay')).toContainText('Workout complete');
    await settle(page);
    await shot(page, '07-summary', { fullPage: true });
    console.log('sets logged:', steps);
    console.log('summary:', (await text('.w-body')).replace(/\n/g, ' | ').slice(0, 400));
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await settle(page);
    await shot(page, '08-today-after', { fullPage: true });
    await openTab(page, 'Progress');
    await shot(page, '09-progress', { fullPage: true });

    const saved = await page.evaluate(() => fetch('/api/state').then((r) => r.json()));
    console.log('keys saved by the server:', Object.keys(saved).sort());
    assert.ok(Object.keys(saved).length > 0, 'server saved no state');
    // WHY: every rep set was a hit, so each one is stored as exactly its target
    const repEntries = Object.values(saved.sessions[0].entries).filter((e) => e.kind === 'reps');
    assert.ok(repEntries.length > 0);
    for (const e of repEntries) assert.deepEqual(e.sets, e.targets);
    // WHY: a reload must read the data back from the server file.
    await page.evaluate(() => localStorage.removeItem('treinoRR.v1'));
    await reloadApp(page);
    await openTab(page, 'Progress');
    console.log(
      'after reload (server only):',
      (await page.innerText('#app')).replace(/\n/g, ' | ').slice(0, 200)
    );
    await openTab(page, 'Today');
    // WHY: the push-up row names its exercise beside the level, whatever the level is now.
    const pushup = page.getByRole('button', { name: /Push-up · Level/ });
    console.log(
      'push-up level now:',
      await pushup.locator('.ex-name').innerText(),
      '|',
      await pushup.locator('.ex-target').innerText()
    );
    await ctx.close();
    assert.deepEqual(errors, []);
  });
});
