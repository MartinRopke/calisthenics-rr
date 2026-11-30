import assert from 'node:assert/strict';
import { test } from '@playwright/test';
import { launchBrowser, newMobileContext, openApp, settle, startServer } from './helpers.js';

test.describe('countdown beeps', () => {
  let server, browser;
  test.beforeAll(async () => {
    server = await startServer();
    browser = await launchBrowser();
  });
  test.afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  test('plays every countdown beep on time after three quick taps on Done', async () => {
    const ctx = await newMobileContext(browser);
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      const Base = window.AudioContext;
      window.__beeps = [];
      window.AudioContext = class extends Base {
        createOscillator() {
          const o = super.createOscillator();
          const start = o.start.bind(o);
          o.start = (at) => {
            window.__beeps.push({
              asked: performance.now(),
              wait: at - this.currentTime,
              freq: o.frequency.value,
            });
            return start(at);
          };
          return o;
        }
      };
    });
    await openApp(page, server.url);
    await page.getByRole('button', { name: 'Start workout', exact: true }).click();
    await settle(page);
    for (let i = 0; i < 3; i++)
      await page.getByRole('button', { name: 'Done', exact: true }).click(); // WHY: the fourth item is timed, so it starts the 3, 2, 1.
    // WHY: the "go" beep (1175 Hz) ends the 3, 2, 1, so every countdown beep has been asked for.
    await page.waitForFunction(() => window.__beeps.some((b) => b.freq === 1175));
    const beeps = await page.evaluate(() => window.__beeps);
    // WHY: "3", "2", "1" are single 660 Hz beeps and "go" is 1175 Hz. Chimes start with a 660 Hz tone
    // followed by 880 Hz, and schedule their later notes ahead on purpose, so only the countdown
    // beeps are judged on time. A slow runner can push the chime of the third tap into the countdown.
    const go = beeps.filter((b) => b.freq === 1175);
    assert.equal(go.length, 1);
    const ticks = beeps.filter(
      (b, i) => b.freq === 660 && !(beeps[i + 1] && beeps[i + 1].freq === 880)
    );
    assert.equal(ticks.length, 3, 'expected the 3, 2 and 1 beeps: ' + JSON.stringify(beeps));
    const late = [...ticks, ...go].filter((b) => b.wait > 0.06);
    assert.deepEqual(late, [], 'countdown beeps played late: ' + JSON.stringify(late));
    await ctx.close();
  });
});
