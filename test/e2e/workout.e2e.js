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
    await page.click('.sheet [data-act=sheet-close] >> nth=-1');

    await page
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Settings', exact: true })
      .click();
    await shot(page, '03-settings', { fullPage: true });
    await page
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Today', exact: true })
      .click();

    await page.getByRole('button', { name: 'Start workout', exact: true }).click();
    await settle(page);
    await shot(page, '04-warmup');
    assert.equal(await count('.vid-box iframe'), 1);
    await shot(page, '04-warmup');
    for (let i = 0; i < 3; i++) await page.click('[data-act=w-warm-next]');
    assert.ok((await text('.w-name')).includes('Deadbugs'));
    // WHY: moving onto a timed item starts its timer by itself, with a 3, 2, 1 lead-in.
    await expect(page.locator('#warmTime')).toHaveText(/^[321]$/);
    await expect(page.locator('#warmTime')).toHaveText(/^(30|29|28) s$/);
    await shot(page, '04b-warmup-timer');
    await page.click('[data-act=w-warm-back]');
    assert.ok((await text('.w-name')).includes('GMB'));
    await page.click('[data-act=w-warm-skip]');
    await page.click('[data-act=w-warm-next]');
    await settle(page);
    await shot(page, '05-set');

    let steps = 0;
    let shotRest = false;
    for (;;) {
      if ((await count('[data-act=w-log]')) === 0) break;
      // WHY: a running hold only offers "Stop, missed", which also logs the set.
      const hit = '[data-act=w-log][data-hit="1"]';
      await page.click((await count(hit)) ? hit : '[data-act=w-log]');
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
        await page.click('[data-act=w-rest-skip]');
      }
      if (steps > 60) break;
    }
    await expect(page.locator('.overlay')).toContainText('Workout complete');
    await settle(page);
    await shot(page, '07-summary', { fullPage: true });
    console.log('sets logged:', steps);
    console.log('summary:', (await text('.w-body')).replace(/\n/g, ' | ').slice(0, 400));
    await page.click('[data-act=w-close]');
    await settle(page);
    await shot(page, '08-today-after', { fullPage: true });
    await page
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Progress', exact: true })
      .click();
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
    await page
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Progress', exact: true })
      .click();
    console.log(
      'after reload (server only):',
      (await page.innerText('#app')).replace(/\n/g, ' | ').slice(0, 200)
    );
    await page
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Today', exact: true })
      .click();
    // WHY: the push-up is the second exercise of Pair 3, after the warm-up and the first two pairs.
    const pushup = page.locator('.plan-grp').nth(3).getByRole('button').nth(1);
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
