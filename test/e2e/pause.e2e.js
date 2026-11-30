import assert from 'node:assert/strict';
import { test } from '@playwright/test';
import { launchBrowser, newMobileContext, startServer } from './helpers.js';

test.describe('pause button', () => {
  let server, browser;
  test.beforeAll(async () => {
    server = await startServer();
    browser = await launchBrowser();
  });
  test.afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  test('freezes the rest timer while paused and resumes it', async () => {
    const ctx = await newMobileContext(browser);
    const page = await ctx.newPage();
    // WHY: the rest timer runs on Playwright's clock, so the test moves time instead of waiting.
    await page.clock.install();
    await page.goto(server.url);
    await page.getByRole('button', { name: 'Start workout', exact: true }).click();
    await page.click('[data-act=w-begin]');
    await page.click('[data-act=w-log][data-hit="1"]');
    const clock = () => page.locator('#restTime').innerText();

    await page.click('[data-act=w-pause]');
    assert.equal(await page.locator('[data-act=w-pause]').innerText(), 'Resume');
    const frozen = await clock();
    await page.clock.runFor(2300);
    assert.equal(await clock(), frozen);

    await page.click('[data-act=w-pause]');
    assert.equal(await page.locator('[data-act=w-pause]').innerText(), 'Pause');
    await page.clock.runFor(2300);
    assert.notEqual(await clock(), frozen);
    await ctx.close();
  });
});
