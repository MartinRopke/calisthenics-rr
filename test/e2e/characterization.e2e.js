// WHY: these tests pin today's behavior so the rearchitecture (step 2) can prove it changes nothing.
// They find elements only by role and visible text, never by class or data attribute, so they must
// pass unchanged against the new UI. Timers run on Playwright's fake clock, so no test waits on
// real time.
import assert from 'node:assert/strict';
import { afterEach, before, after, beforeEach, describe, it } from 'node:test';
import { collectErrors, launchBrowser, newMobileContext, startServer } from './helpers.js';

// WHY: a fixed Monday morning keeps dates, the week and "today" the same on every run.
const MONDAY = new Date('2026-11-30T09:00:00');
const WIDTHS = [
  { name: '390 px', context: (browser) => newMobileContext(browser) },
  {
    name: 'desktop',
    context: (browser) => browser.newContext({ viewport: { width: 1280, height: 800 } }),
  },
];

for (const width of WIDTHS) {
  describe(`characterization at ${width.name}`, () => {
    let browser, server, ctx, page, errors;
    before(async () => {
      browser = await launchBrowser();
    });
    after(async () => {
      await browser?.close();
    });
    beforeEach(async () => {
      server = await startServer();
      ctx = await width.context(browser);
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
      page = await ctx.newPage();
      page.setDefaultTimeout(5_000);
      errors = [];
      collectErrors(page, errors);
      await page.clock.install({ time: MONDAY });
      const loaded = page.waitForResponse((r) => r.url().endsWith('/api/state'));
      await page.goto(server.url);
      await loaded;
      await page.waitForTimeout(100); // WHY: lets the app apply the loaded history before any tap.
      await page.clock.pauseAt(MONDAY.getTime() + 10_000);
    });
    afterEach(async () => {
      await ctx?.close();
      await server?.stop();
      assert.deepEqual(errors, []);
    });

    const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
    const tap = (name, scope) => button(name, scope).click();
    const workout = () => page.getByRole('region', { name: 'Workout in progress' });
    const dialog = (name) => page.getByRole('dialog', { name });
    const see = (text, scope = page) => scope.getByText(text, { exact: true }).first().waitFor();
    const seeSome = (text, scope = page) => scope.getByText(text).first().waitFor();
    const notSee = (text, scope = page) =>
      scope.getByText(text, { exact: true }).first().waitFor({ state: 'detached' });
    const title = () => workout().getByRole('heading', { level: 1 }).innerText();
    const tabTo = (name) => tap(name, page.getByRole('navigation', { name: 'Sections' }));
    const tick = (ms) => page.clock.runFor(ms);
    // WHY: the toast covers the buttons below it until it hides after about 2 s.
    const seeToast = async (text) => {
      await see(text);
      await tick(2_500);
    };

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
      await tap('Finish workout', workout());
      await tap('Save and finish', dialog('Leave workout?'));
      await see('Workout complete', workout());
      await tap('Close', workout());
      await see('Workout done today');
    };

    it('starts a workout on the warm-up', async () => {
      await see('Monday, November 30');
      await tap('Start workout');
      await see('Warm-up · Item 1 of 4', workout());
      assert.equal(await title(), "Yuri's shoulder band warmup");
      await see('1/25', workout());
    });

    it('leaves a workout and resumes it where it stopped, also after a reload', async () => {
      await startAndSkipWarmup();
      await tap('Hit target', workout());
      await tap('Leave workout', workout());
      const leave = dialog('Leave workout?');
      await see('You can save what you did or continue later where you stopped.', leave);
      await tap('Leave and continue later', leave);
      await workout().waitFor({ state: 'detached' });
      await tap('Continue workout');
      await see('Rest · Up next', workout());
      await see('Set 2 of 3 · target 5 reps', workout());

      await tap('Leave workout', workout());
      await tap('Leave and continue later', dialog('Leave workout?'));
      await page.reload();
      await tap('Continue workout');
      await see('Set 2 of 3 · target 5 reps', workout());
    });

    it('discards a workout from the leave box and from Today', async () => {
      await tap('Start workout');
      await tap('Leave workout', workout());
      const leave = dialog('Leave workout?');
      await see('You have not logged any set yet.', leave);
      await button('Continue workout', leave).waitFor();
      await button('Leave workout', leave).waitFor();
      await tap('Discard workout', leave);
      await workout().waitFor({ state: 'detached' });
      await button('Start workout').waitFor();

      await tap('Start workout');
      await tap('Leave workout', workout());
      await tap('Leave workout', dialog('Leave workout?'));
      await tap('Discard');
      await button('Start workout').waitFor();
      await notSee('Continue workout');
    });

    it('runs a set and its rest, then saves the workout', async () => {
      await startAndSkipWarmup();
      await see('Pair 1 of 3 · Set 1 of 3', workout());
      await see('reps target', workout());
      await tap('Hit target', workout());

      await see('Rest · Up next', workout());
      assert.equal(await title(), 'Squat');
      await see('1:30', workout());
      await tap('+ 15 s', workout());
      await see('1:45', workout());
      await tick(45_000);
      await see('1:00', workout());

      await tap('Pause', workout());
      await tick(20_000);
      await see('1:00', workout());
      await tap('Resume', workout());
      await tick(61_000);
      await see('Pair 1 of 3 · Set 2 of 3', workout());

      await tap('Hit target', workout());
      await tap('Skip', workout());
      await see('Pair 1 of 3 · Set 3 of 3', workout());
      await tap('Back', workout());
      await see('Pair 1 of 3 · Set 2 of 3', workout());
      await tap('Missed', workout());
      await tap('Skip', workout());
      await tap('Hit target', workout());
      await see('Romanian deadlift', workout());

      await tap('Finish workout', workout());
      await tap('Save and finish', dialog('Leave workout?'));
      await see('Workout complete', workout());
      // WHY: 126 s passed on the clock, paused time included.
      await see('2 min · 1 exercises', workout());
      await see('5 · 4 · 5', workout());
      await tap('Close', workout());
      await see('Workout done today');
      await button('Repeat workout').waitFor();
      await tabTo('Progress');
      await see('workout');
    });

    it('runs a timed hold and a per side hold', async () => {
      await skipToPlank();
      await see('Core · Set 1 of 3', workout());
      await see('3', workout());
      await button('Stop, missed', workout()).waitFor();
      await tick(3_000);
      await see('10 s', workout());
      await tick(5_000);
      await see('5 s', workout());
      await tick(5_500);

      await see('Rest · Up next', workout());
      assert.equal(await title(), 'Assisted knee Copenhagen plank');
      await see('Set 1 of 3 · target 10 s per side', workout());
      await see('1:00', workout());

      await tap('Back', workout());
      assert.equal(await title(), 'Plank');
      await button('Missed', workout()).waitFor();
      await button('Hit target', workout()).waitFor();
      await tap('Start timer', workout());
      await see('3', workout());
      await tap('Stop, missed', workout());
      await see('Rest · Up next', workout());

      await tap('Skip', workout());
      assert.equal(await title(), 'Assisted knee Copenhagen plank');
      await see('Right side', workout());
      await see('Left side', workout());
      await see('3', workout());
      await tick(13_500);
      // WHY: after the right side the left one waits 15 s for the switch.
      await see('15', workout());
      await tap('Stop, missed', workout());
      await see('Rest · Up next', workout());
      assert.equal(await title(), 'Arch raises');
    });

    it('moves through the warm-up items, the timer and the swap', async () => {
      await tap('Start workout');
      await tap('Wall slides', workout());
      assert.equal(await title(), 'Wall slides');
      await tap('Band or t-shirt', workout());
      assert.equal(await title(), "Yuri's shoulder band warmup");

      await tap('Done', workout());
      await see('Warm-up · Item 2 of 4', workout());
      assert.equal(await title(), 'Squat sky reaches');
      await tap('Skip this item', workout());
      assert.equal(await title(), 'GMB wrist prep');
      await tap('Back', workout());
      assert.equal(await title(), 'Squat sky reaches');
      await tap('Done', workout());
      await tap('Done', workout());

      assert.equal(await title(), 'Deadbugs');
      await see('3', workout());
      assert.equal(await button('Plus 20 seconds', workout()).isDisabled(), true);
      await tick(3_000);
      await see('30 s', workout());
      await tap('Plus 20 seconds', workout());
      await see('50 s', workout());
      await tap('Minus 20 seconds', workout());
      await see('30 s', workout());
      await tick(30_500);
      assert.equal(await title(), 'Squat');
    });

    it('opens the exercise sheet and changes the level', async () => {
      await page.getByRole('button', { name: /^Diamond push-up/ }).click();
      const sheet = dialog('Diamond push-up');
      await see('How to', sheet);
      await see('Progression ladder', sheet);
      await see('Diamond push-up · now', sheet);
      await page.getByRole('button', { name: 'Full push-up', exact: true }).click();
      await see('Full push-up · now', dialog('Full push-up'));
      await page.keyboard.press('Escape');
      await dialog('Full push-up').waitFor({ state: 'detached' });
      await seeSome('Push-up · Level 3 of 5');

      await page.getByRole('button', { name: /^Plank/ }).click();
      await see('Variation', dialog('Plank'));
      await tap('Hanging leg raises', dialog('Plank'));
      await tap('Close', dialog('Tucked hanging leg raises'));
      await page.getByRole('button', { name: /^Tucked hanging leg raises/ }).waitFor();

      await page.getByRole('button', { name: /^Yuri's shoulder band warmup/ }).click();
      await see('Warm-up. 5 to 10 reps.', dialog("Yuri's shoulder band warmup"));
      await tap('Close', dialog("Yuri's shoulder band warmup"));

      await startAndSkipWarmup();
      await tap('How to', workout());
      await tap('Split squat', dialog('Squat'));
      await tap('Close', dialog('Split squat'));
      assert.equal(await title(), 'Split squat');
      await see('reps per side target', workout());
      await tap('Hit target', workout());
      await tap('Hit target', workout());
      await tap('Back', workout());
      await tap('Hit target', workout());
      await tap('Hit target', workout());
      await tap('Skip', workout());
      await tap('How to', workout());
      const locked = dialog('Split squat');
      await see(
        'You already did sets of this exercise today, so the level can only change in your next workout.',
        locked
      );
      assert.equal(await button('Squat', locked).isDisabled(), true);
    });

    it('toggles the equipment and changes the rest times', async () => {
      await tabTo('Settings');
      const bar = page.getByRole('switch', { name: 'I have a pull-up bar' });
      assert.equal(await bar.getAttribute('aria-checked'), 'false');
      await bar.click();
      assert.equal(await bar.getAttribute('aria-checked'), 'true');
      await seeToast('Pull-up added to your workout');
      await page.getByRole('switch', { name: 'I have a safe dip setup' }).click();
      await seeToast('Dip added to your workout');

      // WHY: the first stepper is the strength rest and the second the core rest.
      const increase = page.getByRole('button', { name: 'Increase', exact: true });
      const decrease = page.getByRole('button', { name: 'Decrease', exact: true });
      await increase.nth(0).click();
      await see('105 s');
      for (let i = 0; i < 8; i++) await decrease.nth(0).click();
      await see('30 s');
      await decrease.nth(1).click();
      await see('45 s');

      await tabTo('Today');
      await page.getByRole('button', { name: /^Scapular pulls/ }).waitFor();
      await page.getByRole('button', { name: /^Parallel bar support hold/ }).waitFor();
      await seeSome('3 sets, 30 s rest');
      await see('3 sets, 45 s rest');

      await page.reload();
      await tabTo('Settings');
      assert.equal(
        await page
          .getByRole('switch', { name: 'I have a pull-up bar' })
          .getAttribute('aria-checked'),
        'true'
      );
      await see('30 s');
      await tabTo('Today');
      await tap('Start workout');
      await tap('Skip warm-up', workout());
      assert.equal(await title(), 'Scapular pulls');
      await tap('Hit target', workout());
      await see('0:30', workout());
    });

    it('copies the backup and imports it back', async () => {
      await finishOneSetWorkout();
      await tabTo('Settings');
      const box = page.getByRole('textbox', { name: 'Backup data' });
      const backup = await box.inputValue();
      await tap('Copy');
      await seeToast('Backup copied');
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), backup);

      await tap('Delete everything');
      await tap('Delete everything', dialog('Delete everything?'));
      await box.fill('not a backup');
      await tap('Import');
      await seeToast('Invalid backup. Paste the full text.');
      await box.fill(backup);
      await tap('Import');
      await seeToast('1 workouts imported');
      await tabTo('Progress');
      await see('workout');
    });

    it('deletes a workout from the history', async () => {
      await finishOneSetWorkout();
      await tabTo('Progress');
      await tap('History');
      await page.getByText('30/11', { exact: true }).click();
      await tap('Delete this workout');
      const ask = dialog('Delete this workout?');
      await see(
        'It is removed from your history and the next targets are recalculated. This cannot be undone.',
        ask
      );
      await tap('Cancel', ask);
      await ask.waitFor({ state: 'detached' });
      await tap('Delete this workout');
      await tap('Delete workout', dialog('Delete this workout?'));
      await seeToast('Workout deleted');
      await see('Workouts you finish show up here.');
    });

    it('resets the history and levels but keeps the equipment', async () => {
      await page.getByRole('button', { name: /^Diamond push-up/ }).click();
      await tap('Full push-up', dialog('Diamond push-up'));
      await tap('Close', dialog('Full push-up'));
      await finishOneSetWorkout();
      await tabTo('Settings');
      await page.getByRole('switch', { name: 'I have a pull-up bar' }).click();
      await tick(2_500);

      await tap('Delete everything');
      const ask = dialog('Delete everything?');
      await see(
        'Your workout history is deleted and the levels go back to the start. This cannot be undone.',
        ask
      );
      await tap('Cancel', ask);
      await tap('Delete everything');
      await tap('Delete everything', dialog('Delete everything?'));
      await seeToast('Everything deleted');
      assert.equal(
        await page
          .getByRole('switch', { name: 'I have a pull-up bar' })
          .getAttribute('aria-checked'),
        'true'
      );
      await tabTo('Today');
      await button('Start workout').waitFor();
      await page.getByRole('button', { name: /^Diamond push-up/ }).waitFor();
      await tabTo('Progress');
      await see('workouts');
    });
  });
}
