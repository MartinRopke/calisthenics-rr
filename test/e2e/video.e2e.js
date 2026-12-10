import assert from 'node:assert/strict';
import { expect, test } from '@playwright/test';
import { launchBrowser, newMobileContext, startServer } from './helpers.js';

test.describe('video box', () => {
  let server, browser;
  test.beforeAll(async () => {
    server = await startServer();
    browser = await launchBrowser();
  });
  test.afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  const openWorkout = async (youtube) => {
    const ctx = await newMobileContext(browser);
    const page = await ctx.newPage();
    await page.route(/youtube(-nocookie)?\.com/, youtube);
    await page.goto(server.url);
    await page.getByRole('button', { name: 'Start workout', exact: true }).click();
    return { ctx, page };
  };
  // WHY: the link is found by its text even while hidden, since hiding it is what these tests check.
  const fallback = (page) => page.getByText('Video not loading? Open on YouTube').first();
  const player = (page) => page.locator('iframe').first();

  test('shows a link to YouTube when the player never loads', async () => {
    const { ctx, page } = await openWorkout(() => {}); // WHY: the request hangs, so no load event fires.
    const link = fallback(page);
    await expect(link).toBeHidden(); // WHY: the player gets a few seconds to load before the link is offered.
    await expect(link).toBeVisible({ timeout: 10_000 });
    await expect(link).toHaveAttribute('href', /^https:\/\/www\.youtube\.com\/watch\?v=/);
    await ctx.close();
  });

  test('keeps the link hidden when the player loads', async () => {
    const { ctx, page } = await openWorkout((route) =>
      route.fulfill({ contentType: 'text/html', body: '<html><body>player</body></html>' })
    );
    await expect(player(page).contentFrame().getByText('player')).toBeVisible();
    // WHY: once the player has loaded, the link is taken out of the layout, so its 8 s timer can
    // never show it.
    await expect(fallback(page)).toHaveCSS('display', 'none');
    await ctx.close();
  });

  test('asks YouTube for no captions', async () => {
    const { ctx, page } = await openWorkout((route) => route.fulfill({ body: '' }));
    const src = await player(page).getAttribute('src');
    assert.equal(new URL(src).searchParams.get('cc_load_policy'), '0');
    await ctx.close();
  });

  test('tells the player to unload its captions, since the URL flag is only a default', async () => {
    const player = `<html><body>player<script>
      window.__msgs = [];
      addEventListener('message', (e) => window.__msgs.push(String(e.data)));
    </script></body></html>`;
    const { ctx, page } = await openWorkout((route) =>
      route.fulfill({ contentType: 'text/html', body: player })
    );
    const unloaded = async () => {
      const frame = page.frames().find((f) => f.url().includes('/embed/'));
      const msgs = frame ? await frame.evaluate(() => window.__msgs ?? []) : [];
      return msgs
        .map((m) => JSON.parse(m))
        .some((m) => m.func === 'unloadModule' && m.args[0] === 'captions');
    };
    await expect.poll(unloaded, { message: 'the player never got the unload command' }).toBe(true);
    await ctx.close();
  });
});
