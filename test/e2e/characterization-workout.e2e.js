// WHY: characterization tests (see characterize.js) for the workout overlay.
import assert from 'node:assert/strict';
import { test } from '@playwright/test';
import { characterize } from './characterize.js';

characterize(
  'workout flows',
  ({
    page,
    button,
    tap,
    workout,
    dialog,
    seeText,
    notSee,
    title,
    tabTo,
    tick,
    startAndSkipWarmup,
    skipToPlank,
  }) => {
    test('starts a workout on the warm-up', async () => {
      await seeText('Monday, November 30');
      await tap('Start workout');
      await seeText('Warm-up · Item 1 of 4', workout());
      assert.equal(await title(), 'GMB wrist prep');
      await seeText('1/25', workout());
    });

    test('leaves a workout and resumes it where it stopped, also after a reload', async () => {
      await startAndSkipWarmup();
      await tap('Hit target', workout());
      await tap('Leave workout', workout());
      const leave = dialog('Leave workout?');
      await seeText('You can save what you did or continue later where you stopped.', leave);
      await tap('Leave and continue later', leave);
      await workout().waitFor({ state: 'detached' });
      await tap('Continue workout');
      await seeText('Rest · Up next', workout());
      await seeText('Set 2 of 3 · target 5 reps', workout());

      await tap('Leave workout', workout());
      await tap('Leave and continue later', dialog('Leave workout?'));
      await page().reload();
      await tap('Continue workout');
      await seeText('Set 2 of 3 · target 5 reps', workout());
    });

    test('discards a workout from the leave box and from Today', async () => {
      await tap('Start workout');
      await tap('Leave workout', workout());
      const leave = dialog('Leave workout?');
      await seeText('You have not logged any set yet.', leave);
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

    test('runs a set and its rest, then saves the workout', async () => {
      await startAndSkipWarmup();
      await seeText('Pair 1 of 3 · Set 1 of 3', workout());
      await seeText('reps target', workout());
      await tap('Hit target', workout());

      await seeText('Rest · Up next', workout());
      assert.equal(await title(), 'Squat');
      await seeText('1:30', workout());
      await tap('+ 15 s', workout());
      await seeText('1:45', workout());
      await tick(45_000);
      await seeText('1:00', workout());

      await tap('Pause', workout());
      await tick(20_000);
      await seeText('1:00', workout());
      await tap('Resume', workout());
      await tick(61_000);
      await seeText('Pair 1 of 3 · Set 2 of 3', workout());

      await tap('Hit target', workout());
      await tap('Skip', workout());
      await seeText('Pair 1 of 3 · Set 3 of 3', workout());
      await tap('Back', workout());
      await seeText('Pair 1 of 3 · Set 2 of 3', workout());
      await tap('Missed', workout());
      await tap('Skip', workout());
      await tap('Hit target', workout());
      await seeText('Romanian deadlift', workout());

      // WHY: the X finishes the workout; the Finish link left the bar (deliberate change).

      await tap('Leave workout', workout());
      await tap('Save and finish', dialog('Leave workout?'));
      await seeText('Workout complete', workout());
      // WHY: 126 s passed on the clock, paused time included.
      await seeText('2 min · 1 exercise', workout());
      // WHY: the summary marks each set as hit or missed instead of the stored numbers (deliberate change).
      await seeText('Target 3 × 5 · Missed 1 of 3', workout());
      await workout()
        .getByLabel('Squat: set 1 hit, set 2 missed, set 3 hit', { exact: true })
        .waitFor();
      await tap('Close', workout());
      await seeText('Workout done today');
      await button('Repeat workout').waitFor();
      await tabTo('Progress');
      await tap('History');
      await seeText('30/11');
    });

    test('runs a timed hold and a per side hold', async () => {
      await skipToPlank();
      await seeText('Core · Set 1 of 3', workout());
      await seeText('3', workout());
      await button('Stop, missed', workout()).waitFor();
      await tick(1_000);
      await seeText('2', workout());
      await tick(2_000);
      await seeText('10 s', workout());
      await tick(5_000);
      await seeText('5 s', workout());
      await tick(5_500);

      await seeText('Rest · Up next', workout());
      assert.equal(await title(), 'Assisted knee Copenhagen plank');
      await seeText('Set 1 of 3 · target 10 s per side', workout());
      await seeText('1:00', workout());

      await tap('Back', workout());
      assert.equal(await title(), 'Plank');
      await button('Missed', workout()).waitFor();
      await button('Hit target', workout()).waitFor();
      await tap('Start timer', workout());
      await seeText('3', workout());
      await tap('Stop, missed', workout());
      await seeText('Rest · Up next', workout());

      await tap('Skip', workout());
      assert.equal(await title(), 'Assisted knee Copenhagen plank');
      await seeText('Right side', workout());
      await seeText('Left side', workout());
      await seeText('3', workout());
      await tick(13_500);
      // WHY: after the right side the left one waits 15 s for the switch.
      await seeText('15', workout());
      await tap('Stop, missed', workout());
      await seeText('Rest · Up next', workout());
      assert.equal(await title(), 'Arch raises');

      // WHY: the summary marks a missed hold against its target, and a per side set keeps the
      // weaker side (deliberate change: it showed the stored 5 s before). The X finishes the
      // workout; the Finish link left the bar (deliberate change).
      await tap('Leave workout', workout());
      await tap('Save and finish', dialog('Leave workout?'));
      await seeText('Workout complete', workout());
      const rows = await workout().innerText();
      assert.match(rows, /Plank\s+Target 3 × 10 s · Missed 1 of 3/);
      assert.match(rows, /Assisted knee Copenhagen plank\s+Target 3 × 10 s · Missed 1 of 3/);
    });

    test('moves through the warm-up items, the timer and the swap', async () => {
      await tap('Start workout');
      assert.equal(await title(), 'GMB wrist prep');
      await tap('Done', workout());
      await seeText('Warm-up · Item 2 of 4', workout());
      await tap('Wall slides', workout());
      assert.equal(await title(), 'Wall slides');
      await tap('Band or t-shirt', workout());
      assert.equal(await title(), "Yuri's shoulder band warmup");

      await tap('Done', workout());
      await seeText('Warm-up · Item 3 of 4', workout());
      assert.equal(await title(), 'Squat sky reaches');
      await tap('Skip this item', workout());
      assert.equal(await title(), 'Deadbugs');
      await tap('Back', workout());
      assert.equal(await title(), 'Squat sky reaches');
      await tap('Done', workout());

      assert.equal(await title(), 'Deadbugs');
      await seeText('13', workout());
      assert.equal(await button('Plus 20 seconds', workout()).isDisabled(), true);
      await tick(11_000);
      await seeText('2', workout());
      await tick(2_000);
      await seeText('30 s', workout());
      await tap('Plus 20 seconds', workout());
      await seeText('50 s', workout());
      await tap('Minus 20 seconds', workout());
      await seeText('30 s', workout());
      await tick(30_500);
      assert.equal(await title(), 'Squat');
    });
  }
);
