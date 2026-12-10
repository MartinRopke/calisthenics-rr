// WHY: the characterization tests pin today's behavior so the rearchitecture (step 2) can prove it
// changes nothing. They find elements only by role and visible text, never by class or data
// attribute, so they must pass unchanged against the new UI. Workout timers run on Playwright's fake
// clock, so no test waits for a rest, a hold or a toast in real time.
import assert from 'node:assert/strict';
import { test } from '@playwright/test';
import {
  collectErrors,
  launchBrowser,
  newDesktopContext,
  newMobileContext,
  startServer,
} from './helpers.js';

// WHY: a fixed Monday morning keeps dates, the week and "today" the same on every run.
const MONDAY = new Date('2026-11-30T09:00:00');
// WHY: the toast hides itself after about 2 s, and until then it covers the buttons below it.
const TOAST_MS = 2_500;
const WIDTHS = [
  { name: '390 px', context: newMobileContext },
  { name: 'desktop', context: newDesktopContext },
];

// WHY: each test gets its own server (an empty history) and browser context, at both widths.
export const characterize = (title, defineTests) => {
  for (const width of WIDTHS) {
    test.describe(`${title} at ${width.name}`, () => {
      let browser, server, ctx, page, errors;
      test.beforeAll(async () => {
        browser = await launchBrowser();
      });
      test.afterAll(async () => {
        await browser?.close();
      });
      test.beforeEach(async () => {
        server = await startServer();
        ctx = await width.context(browser);
        await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
        // WHY: the real YouTube player throws its own errors on some networks (it failed in CI),
        // and these tests pin the app, not YouTube. video.e2e.js covers the embed.
        await ctx.route(/youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com/, (route) =>
          route.fulfill({ contentType: 'text/html', body: '<html><body>player</body></html>' })
        );
        page = await ctx.newPage();
        page.setDefaultTimeout(5_000);
        errors = [];
        collectErrors(page, errors);
        await page.clock.install({ time: MONDAY });
        await page.goto(server.url);
        // WHY: Settings shows where the history is saved once the app has loaded it, so no tap can
        // race the load.
        const tabs = page.getByRole('navigation', { name: 'Sections' });
        await tabs.getByRole('button', { name: 'Settings', exact: true }).click();
        await page.getByText('Saved to the file data/treino.json on this computer.').waitFor();
        await tabs.getByRole('button', { name: 'Today', exact: true }).click();
        // WHY: from here on time moves only when a test calls tick(), so timer readings are exact.
        await page.clock.pauseAt(MONDAY.getTime() + 10_000);
      });
      test.afterEach(async () => {
        await ctx?.close();
        await server?.stop();
        assert.deepEqual(errors, []);
      });

      const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
      const tap = (name, scope) => button(name, scope).click();
      const workout = () => page.getByRole('region', { name: 'Workout in progress' });
      const dialog = (name) => page.getByRole('dialog', { name });
      const seeText = (text, scope = page) =>
        scope.getByText(text, { exact: true }).first().waitFor();
      const seeTextContaining = (text, scope = page) => scope.getByText(text).first().waitFor();
      const notSee = (text, scope = page) =>
        scope.getByText(text, { exact: true }).first().waitFor({ state: 'detached' });
      const title = () => workout().getByRole('heading', { level: 1 }).innerText();
      const tabTo = (name) => tap(name, page.getByRole('navigation', { name: 'Sections' }));
      const tick = (ms) => page.clock.runFor(ms);
      const seeToast = async (text) => {
        await seeText(text);
        await tick(TOAST_MS);
      };
      // WHY: an exercise row is one button whose name starts with the exercise.
      const exerciseRow = (name) => page.getByRole('button', { name: new RegExp('^' + name) });
      const barSwitch = () => page.getByRole('switch', { name: 'I have a pull-up bar' });

      const startAndSkipWarmup = async () => {
        await tap('Start workout');
        await tap('Skip warm-up', workout());
        assert.equal(await title(), 'Squat');
      };
      const skipToPlank = async () => {
        await startAndSkipWarmup();
        for (const next of ['Romanian deadlift', 'Incline row', 'Diamond push-up', 'Plank']) {
          await tap('Skip exercise', workout());
          assert.equal(await title(), next);
        }
      };
      // WHY: one hit squat set, then Save and finish, leaves one workout in the history.
      const finishOneSetWorkout = async () => {
        await startAndSkipWarmup();
        await tap('Hit target', workout());
        // WHY: the X finishes the workout; the Finish link left the bar (deliberate change).
        await tap('Leave workout', workout());
        await tap('Save and finish', dialog('Leave workout?'));
        await seeText('Workout complete', workout());
        await tap('Close', workout());
        await seeText('Workout done today');
      };

      defineTests({
        page: () => page,
        button,
        tap,
        workout,
        dialog,
        seeText,
        seeTextContaining,
        notSee,
        title,
        tabTo,
        tick,
        seeToast,
        exerciseRow,
        barSwitch,
        startAndSkipWarmup,
        skipToPlank,
        finishOneSetWorkout,
      });
    });
  }
};
