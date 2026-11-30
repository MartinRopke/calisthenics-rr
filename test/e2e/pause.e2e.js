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
    await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
    await page.getByRole('button', { name: 'Hit target', exact: true }).click();
    const clock = () => page.locator('#restTime').innerText();

    // WHY: the button reads Pause or Resume, so it is found by either name.
    const pause = page.getByRole('button', { name: /^(Pause|Resume)$/ });
    await pause.click();
    assert.equal(await pause.innerText(), 'Resume');
    const frozen = await clock();
    await page.clock.runFor(2300);
    assert.equal(await clock(), frozen);

    await pause.click();
    assert.equal(await pause.innerText(), 'Pause');
    await page.clock.runFor(2300);
    assert.notEqual(await clock(), frozen);
    await ctx.close();
  });
});
