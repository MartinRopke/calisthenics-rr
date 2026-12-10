import assert from 'node:assert/strict';
import { test } from '@playwright/test';
import { prescribe } from '../../src/progression/index.ts';
import { finishWorkout } from '../../src/workout/index.ts';
import { applyFinish, defaultState } from '../../src/history/index.ts';
import { launchBrowser, openApp, settle, startServer } from './helpers.js';

const rect = (page, sel) =>
  page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect();
    return r && { top: r.top, bottom: r.bottom };
  }, sel);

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
    return { ctx, page };
  };

  for (const viewport of [
    { width: 577, height: 827 },
    { width: 577, height: 700 },
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
  ]) {
    test(`keeps the warm-up video clear of the swap chips and the buttons at ${viewport.width}x${viewport.height}`, async () => {
      const { ctx, page } = await open(viewport);
      await page.getByRole('button', { name: 'Start workout', exact: true }).click();
      await page.getByRole('button', { name: 'Done', exact: true }).click(); // WHY: the shoulder item, with the swap chips, comes after the wrist prep.
      await settle(page);
      await page
        .getByRole('group', { name: 'Swap exercise' })
        .getByRole('button')
        .last()
        .dispatchEvent('click'); // WHY: the longest warm-up screen. It may sit behind the video, so the click is dispatched.
      await settle(page);
      const swap = await rect(page, '.swap');
      const box = await rect(page, '.vid-box');
      const links = await rect(page, '.w-actions');
      assert.ok(
        box.top >= swap.bottom - 1,
        `video starts at ${box.top}, swap chips end at ${swap.bottom}`
      );
      assert.ok(
        box.bottom <= links.top + 1,
        `video ends at ${box.bottom}, buttons start at ${links.top}`
      );
      await ctx.close();
    });
  }

  test('keeps the set screen video clear of the buttons in a short window', async () => {
    const { ctx, page } = await open({ width: 577, height: 600 });
    await page.getByRole('button', { name: 'Start workout', exact: true }).click();
    await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
    await settle(page);
    const box = await rect(page, '.vid-box');
    const links = await rect(page, '.w-actions');
    assert.ok(
      box.bottom <= links.top + 1,
      `video ends at ${box.bottom}, buttons start at ${links.top}`
    );
    await ctx.close();
  });

  for (const viewport of [
    { width: 577, height: 827 },
    { width: 577, height: 650 },
    { width: 1280, height: 800 },
  ]) {
    test(`gives the set and rest videos a tight card with breathing room at ${viewport.width}x${viewport.height}`, async () => {
      const { ctx, page } = await open(viewport);
      const gaps = () =>
        page.evaluate(() => {
          const box = document.querySelector('.vid-box').getBoundingClientRect();
          const cap = document.querySelector('.vid-box .vid-cap').getBoundingClientRect();
          const prev = document.querySelector('.vid-box').previousElementSibling;
          const above = prev ? box.top - prev.getBoundingClientRect().bottom : 99;
          const below = document.querySelector('.w-actions')
            ? document.querySelector('.w-actions').getBoundingClientRect().top - box.bottom
            : 99;
          return { empty: box.bottom - cap.bottom, above, below };
        });
      await page.getByRole('button', { name: 'Start workout', exact: true }).click();
      await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
      await settle(page);
      const set = await gaps();
      assert.ok(set.empty <= 2, `empty space inside the set video card: ${set.empty}px`);
      assert.ok(set.above >= 8, `set video is ${set.above}px below the controls`);
      assert.ok(set.below >= 8, `set video is ${set.below}px above the buttons`);
      await page.getByRole('button', { name: 'Hit target', exact: true }).click();
      await settle(page);
      const rest = await gaps();
      assert.ok(rest.empty <= 2, `empty space inside the rest video card: ${rest.empty}px`);
      assert.ok(rest.above >= 8, `rest video is ${rest.above}px below the chips`);
      assert.ok(rest.below >= 8, `rest video is ${rest.below}px above the buttons`);
      await ctx.close();
    });
  }

  for (const viewport of [
    { width: 577, height: 827 },
    { width: 577, height: 640 },
    { width: 1280, height: 800 },
  ]) {
    test(`fits warm-up, set and rest on one page without scrolling at ${viewport.width}x${viewport.height}`, async () => {
      const { ctx, page } = await open(viewport);
      const check = async (what) => {
        const m = await page.evaluate(() => {
          const b = document.querySelector('.w-body');
          const links = document.querySelector('.w-bar').getBoundingClientRect();
          return { scroll: b.scrollHeight - b.clientHeight, bottom: links.bottom };
        });
        assert.ok(m.scroll <= 1, `${what} scrolls by ${m.scroll}px`);
        assert.ok(m.bottom <= viewport.height, `${what} links end below the window: ${m.bottom}`);
      };
      await page.getByRole('button', { name: 'Start workout', exact: true }).click();
      await settle(page);
      await check('warm-up');
      await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
      await settle(page);
      await check('set');
      await page.getByRole('button', { name: 'Hit target', exact: true }).click();
      await settle(page);
      await check('rest');
      await ctx.close();
    });
  }

  test('centers the -20 / +20 labels and does not clip the chips shadow', async () => {
    const { ctx, page } = await open({ width: 577, height: 827 });
    await page.getByRole('button', { name: 'Start workout', exact: true }).click();
    await page.getByRole('button', { name: 'Done', exact: true }).click(); // WHY: the shoulder item, with the swap chips, comes after the wrist prep.
    await settle(page);
    const chips = await page.evaluate(() => {
      const row = document.querySelector('.swap .pathsel');
      const b = row.querySelector('button').getBoundingClientRect();
      return { room: row.getBoundingClientRect().bottom - b.bottom };
    });
    assert.ok(chips.room >= 4, `only ${chips.room}px under the chips, so their shadow is cut`);
    // WHY: Hover lifts the chip 2px and grows its shadow to 5px: both must stay inside the scrolling row.
    await page.hover('.swap .pathsel button');
    await settle(page);
    const lifted = await page.evaluate(() => {
      const row = document.querySelector('.swap .pathsel').getBoundingClientRect();
      const b = document.querySelector('.swap .pathsel button').getBoundingClientRect();
      return { top: b.top - row.top, bottom: row.bottom - (b.bottom + 5) };
    });
    assert.ok(lifted.top >= 0, `hovered chip sticks ${-lifted.top}px out of the top`);
    assert.ok(lifted.bottom >= 0, `hovered chip shadow is cut by ${-lifted.bottom}px`);
    for (let i = 0; i < 2; i++)
      await page.getByRole('button', { name: 'Done', exact: true }).click();
    await settle(page);
    const off = [];
    for (const name of ['Minus 20 seconds', 'Plus 20 seconds'])
      off.push(
        await page.getByRole('button', { name, exact: true }).evaluate((b) => {
          const r = document.createRange();
          r.selectNodeContents(b);
          const t = r.getBoundingClientRect();
          const box = b.getBoundingClientRect();
          return Math.abs(t.left + t.width / 2 - (box.left + box.width / 2));
        })
      );
    for (const o of off) assert.ok(o <= 2, `label is ${o}px off center`);
    await ctx.close();
  });

  test('keeps the yellow "then: ..." label and the "+1 rep" chip in one piece', async () => {
    // WHY: Wednesday 2026-03-04: Romanian deadlift targets are 3 x 7 today and 3 x 8 on Friday, when it levels up.
    const s = defaultState();
    for (const [date, reps] of [
      ['2026-02-25', 5],
      ['2026-02-27', 6],
    ]) {
      const p = prescribe(s, 'hinge');
      const logged = {
        hinge: { levelId: p.level.id, sets: [reps, reps, reps], targets: p.targets },
      };
      Object.assign(
        s,
        applyFinish(s, finishWorkout(s, { startedAt: 1, logged, warmDone: 4 }, date, 0))
      );
    }
    await fetch(server.url + 'api/state', { method: 'PUT', body: JSON.stringify(s) });
    const ctx = await browser.newContext({
      viewport: { width: 500, height: 900 },
      colorScheme: 'dark',
    });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date('2026-03-04T10:00:00'));
    await openApp(page, server.url);
    await page
      .getByRole('group', { name: 'Choose a day' })
      .getByRole('button', { name: '6 Fri', exact: true })
      .click();
    await settle(page);
    const pieces = await page.evaluate(() =>
      [...document.querySelectorAll('.up-tag, .chg')].map((e) => ({
        text: e.textContent,
        lines: e.getClientRects().length,
      }))
    );
    assert.ok(
      pieces.some((p) => p.text.startsWith('then:')),
      JSON.stringify(pieces)
    );
    for (const p of pieces) assert.equal(p.lines, 1, `"${p.text}" breaks across lines`);
    await ctx.close();
  });
});
