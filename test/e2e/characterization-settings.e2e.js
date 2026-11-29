// WHY: characterization tests (see characterize.js) for the sheets, settings and history.
import assert from 'node:assert/strict';
import { test } from '@playwright/test';
import { characterize } from './characterize.js';

characterize(
  'home and settings flows',
  ({
    page,
    button,
    tap,
    workout,
    dialog,
    seeText,
    seeTextContaining,
    title,
    tabTo,
    seeToast,
    exerciseRow,
    barSwitch,
    startAndSkipWarmup,
    finishOneSetWorkout,
  }) => {
    test('opens the exercise sheet and changes the level', async () => {
      await exerciseRow('Diamond push-up').click();
      const sheet = dialog('Diamond push-up');
      await seeText('How to', sheet);
      await seeText('Progression ladder', sheet);
      await seeText('Diamond push-up · now', sheet);
      await tap('Full push-up');
      await seeText('Full push-up · now', dialog('Full push-up'));
      await page().keyboard.press('Escape');
      await dialog('Full push-up').waitFor({ state: 'detached' });
      await seeTextContaining('Push-up · Level 3 of 5');

      await exerciseRow('Plank').click();
      await seeText('Variation', dialog('Plank'));
      await tap('Hanging leg raises', dialog('Plank'));
      await tap('Close', dialog('Tucked hanging leg raises'));
      await exerciseRow('Tucked hanging leg raises').waitFor();

      await exerciseRow("Yuri's shoulder band warmup").click();
      await seeText('Warm-up. 5 to 10 reps.', dialog("Yuri's shoulder band warmup"));
      await tap('Close', dialog("Yuri's shoulder band warmup"));
    });

    test('changes the level in a workout until a set is logged', async () => {
      await startAndSkipWarmup();
      await tap('How to', workout());
      await tap('Split squat', dialog('Squat'));
      await tap('Close', dialog('Split squat'));
      assert.equal(await title(), 'Split squat');
      await seeText('reps per side target', workout());
      await tap('Hit target', workout());
      await tap('Hit target', workout());
      await tap('Back', workout());
      await tap('Hit target', workout());
      await tap('Hit target', workout());
      await tap('Skip', workout());
      await tap('How to', workout());
      const locked = dialog('Split squat');
      await seeText(
        'You already did sets of this exercise today, so the level can only change in your next workout.',
        locked
      );
      assert.equal(await button('Squat', locked).isDisabled(), true);
    });

    test('toggles the equipment and changes the rest times', async () => {
      await tabTo('Settings');
      const bar = barSwitch();
      assert.equal(await bar.getAttribute('aria-checked'), 'false');
      await bar.click();
      assert.equal(await bar.getAttribute('aria-checked'), 'true');
      await seeToast('Pull-up added to your workout');
      await page().getByRole('switch', { name: 'I have a safe dip setup' }).click();
      await seeToast('Dip added to your workout');

      // WHY: the first stepper is the strength rest and the second the core rest.
      const increase = page().getByRole('button', { name: 'Increase', exact: true });
      const decrease = page().getByRole('button', { name: 'Decrease', exact: true });
      await increase.nth(0).click();
      await seeText('105 s');
      for (let i = 0; i < 8; i++) await decrease.nth(0).click();
      await seeText('30 s');
      await decrease.nth(1).click();
      await seeText('45 s');

      await tabTo('Today');
      await exerciseRow('Scapular pulls').waitFor();
      await exerciseRow('Parallel bar support hold').waitFor();
      await seeTextContaining('3 sets, 30 s rest');
      await seeText('3 sets, 45 s rest');

      await page().reload();
      await tabTo('Settings');
      assert.equal(await barSwitch().getAttribute('aria-checked'), 'true');
      await seeText('30 s');
      await tabTo('Today');
      await tap('Start workout');
      await tap('Skip warm-up', workout());
      assert.equal(await title(), 'Scapular pulls');
      await tap('Hit target', workout());
      await seeText('0:30', workout());
    });

    test('copies the backup and imports it back', async () => {
      await finishOneSetWorkout();
      await tabTo('Settings');
      const box = page().getByRole('textbox', { name: 'Backup data' });
      const backup = await box.inputValue();
      await tap('Copy');
      await seeToast('Backup copied');
      assert.equal(await page().evaluate(() => navigator.clipboard.readText()), backup);

      await tap('Delete everything');
      await tap('Delete everything', dialog('Delete everything?'));
      await box.fill('not a backup');
      await tap('Import');
      await seeToast('Invalid backup. Paste the full text.');
      await box.fill(backup);
      await tap('Import');
      // WHY: "1 workouts" pins today's text as it is, plural and all.
      await seeToast('1 workouts imported');
      await tabTo('Progress');
      await tap('History');
      await seeText('30/11');
    });

    test('deletes a workout from the history', async () => {
      await finishOneSetWorkout();
      await tabTo('Progress');
      await tap('History');
      await page().getByText('30/11', { exact: true }).click();
      await tap('Delete this workout');
      const ask = dialog('Delete this workout?');
      await seeText(
        'It is removed from your history and the next targets are recalculated. This cannot be undone.',
        ask
      );
      await tap('Cancel', ask);
      await ask.waitFor({ state: 'detached' });
      await tap('Delete this workout');
      await tap('Delete workout', dialog('Delete this workout?'));
      await seeToast('Workout deleted');
      await seeText('Workouts you finish show up here.');
    });

    test('resets the history and levels but keeps the equipment', async () => {
      await exerciseRow('Diamond push-up').click();
      await tap('Full push-up', dialog('Diamond push-up'));
      await tap('Close', dialog('Full push-up'));
      await finishOneSetWorkout();
      await tabTo('Settings');
      await barSwitch().click();
      await seeToast('Pull-up added to your workout');

      await tap('Delete everything');
      const ask = dialog('Delete everything?');
      await seeText(
        'Your workout history is deleted and the levels go back to the start. This cannot be undone.',
        ask
      );
      await tap('Cancel', ask);
      await tap('Delete everything');
      await tap('Delete everything', dialog('Delete everything?'));
      await seeToast('Everything deleted');
      assert.equal(await barSwitch().getAttribute('aria-checked'), 'true');
      await tabTo('Today');
      await button('Start workout').waitFor();
      await exerciseRow('Diamond push-up').waitFor();
      await tabTo('Progress');
      await tap('History');
      await seeText('Workouts you finish show up here.');
    });
  }
);
