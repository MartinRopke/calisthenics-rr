// WHY: visual baselines of every screen of today's app, so the rearchitecture (step 2) can prove
// each converted screen still looks the same. They go away with the redesign.
import assert from 'node:assert/strict';
import { expect, test } from '@playwright/test';
import {
  collectErrors,
  launchBrowser,
  newDesktopContext,
  newMobileContext,
  startServer,
} from './helpers.js';

// WHY: a fixed Monday morning keeps the dates, the week and "today" the same on every run.
const MONDAY = new Date('2026-11-30T09:00:00');
const WIDTHS = [
  { name: '390', context: newMobileContext },
  { name: 'desktop', context: newDesktopContext },
];
const SCHEMES = ['light', 'dark'];

for (const width of WIDTHS) {
  for (const scheme of SCHEMES) {
    test.describe(`screens at ${width.name} in ${scheme}`, () => {
      let browser, server, ctx, page, errors;
      test.beforeAll(async () => {
        browser = await launchBrowser();
      });
      test.afterAll(async () => {
        await browser?.close();
      });
      test.beforeEach(async () => {
        server = await startServer();
        ctx = await width.context(browser, { colorScheme: scheme });
        // WHY: the player and the web font come from the network, which would make every picture
        // depend on it. The player is masked, and the text falls back to the system font.
        await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com/, (route) =>
          route.fulfill({ contentType: 'text/html', body: '<html><body>player</body></html>' })
        );
        await ctx.route(/fonts\.googleapis\.com/, (route) =>
          route.fulfill({ contentType: 'text/css', body: '' })
        );
        page = await ctx.newPage();
        page.setDefaultTimeout(5_000);
        errors = [];
        collectErrors(page, errors);
        await page.clock.install({ time: MONDAY });
        await page.goto(server.url);
        // WHY: Settings shows where the history is saved once the app has loaded it.
        await tabTo('Settings');
        await page.getByText('Saved to the file data/treino.json on this computer.').waitFor();
        await tabTo('Today');
        // WHY: timers stand still, so a countdown reads the same in every picture.
        await page.clock.pauseAt(MONDAY.getTime() + 10_000);
      });
      test.afterEach(async () => {
        await ctx?.close();
        await server?.stop();
        assert.deepEqual(errors, []);
      });

      const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
      const tap = (name, scope) => button(name, scope).click();
      const tabTo = (name) => tap(name, page.getByRole('navigation', { name: 'Sections' }));
      const workout = () => page.getByRole('region', { name: 'Workout in progress' });
      const seeText = (text, scope = page) =>
        scope.getByText(text, { exact: true }).first().waitFor();
      const title = () => workout().getByRole('heading', { level: 1 }).innerText();
      // WHY: soft, so one run reports every screen that changed, not only the first.
      const matches = (name, options = {}) =>
        expect.soft(page).toHaveScreenshot(`${name}-${width.name}-${scheme}.png`, {
          mask: [page.locator('iframe')],
          ...options,
        });
      const fullPage = { fullPage: true };

      test('Today, the exercise sheet, Progress and Settings before any workout', async () => {
        await seeText('Monday, November 30');
        await matches('today', fullPage);

        await page.getByRole('button', { name: /^Diamond push-up/ }).click();
        await seeText('Progression ladder', page.getByRole('dialog', { name: 'Diamond push-up' }));
        await matches('exercise-sheet');
        await page.keyboard.press('Escape');
        await page.getByRole('dialog', { name: 'Diamond push-up' }).waitFor({ state: 'detached' });

        await tabTo('Progress');
        await matches('progress-overview', fullPage);
        await tap('History');
        await seeText('Workouts you finish show up here.');
        await matches('progress-history', fullPage);

        await tabTo('Settings');
        await matches('settings', fullPage);
      });

      test('each workout phase, then Today and Progress with one workout', async () => {
        await tap('Start workout');
        await seeText('Warm-up · Item 1 of 4', workout());
        await matches('workout-warmup');

        await tap('Skip warm-up', workout());
        await seeText('Pair 1 of 3 · Set 1 of 3', workout());
        await matches('workout-set');

        await tap('Hit target', workout());
        await seeText('Rest · Up next', workout());
        await matches('workout-rest');

        await tap('Skip', workout());
        for (let i = 0; i < 4; i++) await tap('Skip exercise', workout());
        assert.equal(await title(), 'Plank');
        await page.clock.runFor(3_000);
        await seeText('10 s', workout());
        await matches('workout-hold');

        await tap('Finish workout', workout());
        await tap('Save and finish', page.getByRole('dialog', { name: 'Leave workout?' }));
        await seeText('Workout complete', workout());
        await matches('workout-summary');

        await tap('Close', workout());
        await seeText('Workout done today');
        await matches('today-done', fullPage);
        await tabTo('Progress');
        await matches('progress-overview-done', fullPage);
        await tap('History');
        await seeText('30/11');
        await matches('progress-history-done', fullPage);
      });
    });
  }
}
