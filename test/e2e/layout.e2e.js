import assert from 'node:assert/strict';
import { test } from '@playwright/test';
import { launchBrowser, openApp, settle, startServer } from './helpers.js';

// WHY: these tests find what a person sees (the video, its caption, the buttons, the swap chips) by
// role and text and compare where they sit, so a change of class names or markup leaves them alone.
const box = async (locator) => {
  const b = await locator.boundingBox();
  assert.ok(b, 'element is not on screen');
  return { top: b.y, bottom: b.y + b.height, left: b.x, right: b.x + b.width };
};
const join = (a, b) => ({
  top: Math.min(a.top, b.top),
  bottom: Math.max(a.bottom, b.bottom),
  left: Math.min(a.left, b.left),
  right: Math.max(a.right, b.right),
});
// WHY: 1 px of slack, since edges that touch may round to overlap by a fraction of a pixel.
const overlap = (a, b) =>
  a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;

test.describe('layout on a desktop window', () => {
  let server, browser;
  test.beforeAll(async () => {
    server = await startServer();
    browser = await launchBrowser();
  });
  test.afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  const open = async (viewport) => {
    const ctx = await browser.newContext({ viewport, colorScheme: 'dark' });
    const page = await ctx.newPage();
    await openApp(page, server.url);
    const workout = page.getByRole('region', { name: 'Workout in progress' });
    const buttons = async () => Promise.all((await workout.getByRole('button').all()).map(box));
    // WHY: the video card is the player and the caption under it, which names the video.
    const video = async () => {
      const player = workout.locator('iframe');
      const caption = workout.getByText(`${await player.getAttribute('title')} · `);
      return join(await box(player), await box(caption));
    };
    return { ctx, page, buttons, video };
  };

  const coversNoButton = async ({ buttons, video }, what) => {
    const v = await video();
    for (const b of await buttons())
      assert.ok(!overlap(v, b), `${what} video ${JSON.stringify(v)} covers ${JSON.stringify(b)}`);
  };

  for (const viewport of [
    { width: 577, height: 827 },
    { width: 577, height: 700 },
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
  ]) {
    test(`keeps the warm-up video clear of the swap chips and the buttons at ${viewport.width}x${viewport.height}`, async () => {
      const screen = await open(viewport);
      const { ctx, page } = screen;
      await page.getByRole('button', { name: 'Start workout', exact: true }).click();
      await page.getByRole('button', { name: 'Done', exact: true }).click(); // WHY: the shoulder item, with the swap chips, comes after the wrist prep.
      await settle(page);
      const swap = page.getByRole('group', { name: 'Swap exercise' });
      await swap.getByRole('button').last().dispatchEvent('click'); // WHY: the longest warm-up screen. It may sit behind the video, so the click is dispatched.
      await settle(page);
      const v = await screen.video();
      const chips = await box(swap);
      assert.ok(!overlap(v, chips), `video ${JSON.stringify(v)} covers the swap chips`);
      await coversNoButton(screen, 'warm-up');
      await ctx.close();
    });
  }

  test('keeps the set screen video clear of the buttons in a short window', async () => {
    const screen = await open({ width: 577, height: 600 });
    const { ctx, page } = screen;
    await page.getByRole('button', { name: 'Start workout', exact: true }).click();
    await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
    await settle(page);
    await coversNoButton(screen, 'set');
    await ctx.close();
  });

  for (const viewport of [
    { width: 577, height: 827 },
    { width: 577, height: 640 },
    { width: 1280, height: 800 },
  ]) {
    test(`fits warm-up, set and rest in the window without scrolling at ${viewport.width}x${viewport.height}`, async () => {
      const screen = await open(viewport);
      const { ctx, page } = screen;
      const fits = async (what) => {
        for (const b of await screen.buttons())
          assert.ok(b.bottom <= viewport.height + 1, `${what}: a button ends at ${b.bottom}`);
        const v = await screen.video();
        assert.ok(v.bottom <= viewport.height + 1, `${what}: the video ends at ${v.bottom}`);
      };
      await page.getByRole('button', { name: 'Start workout', exact: true }).click();
      await settle(page);
      await fits('warm-up');
      await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
      await settle(page);
      await fits('set');
      await page.getByRole('button', { name: 'Hit target', exact: true }).click();
      await settle(page);
      await fits('rest');
      await ctx.close();
    });
  }
});
