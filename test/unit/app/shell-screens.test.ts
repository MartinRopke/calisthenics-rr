import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { start } from '../../../src/workout/index.ts';
import { adjustRest, defaultState, toggleSetting } from '../../../src/history/index.ts';
import { T0, begun, setup, state } from './shell-setup.ts';

describe('the history', () => {
  it('saves a change', () => {
    const s = setup();
    s.shell.settings.change((d) => toggleSetting(d, 'hasBar'));
    assert.equal(s.saved.at(-1)?.settings.hasBar, true);
  });

  it('saves nothing when a change leaves the history as it was', () => {
    const s = setup();
    s.shell.settings.change((d) => d);
    assert.deepEqual(s.saved, []);
  });

  it('asks before deleting everything', () => {
    const s = setup();
    s.shell.settings.askStartOver();
    assert.deepEqual(state(s).sheet, { kind: 'confirm', ask: { kind: 'startOver' } });
  });

  it('deletes everything once confirmed', () => {
    const s = setup();
    s.shell.settings.change((d) => adjustRest(d, 'restMain', 1));
    s.shell.sheet.startOver();
    assert.deepEqual(
      [state(s).data.settings.restMain, state(s).toast?.text],
      [defaultState().settings.restMain, 'Everything deleted']
    );
  });

  it('asks before deleting a workout, saying whether its level ups stay', () => {
    const s = setup();
    s.shell.progress.askDeleteSession('s1');
    assert.deepEqual(state(s).sheet, {
      kind: 'confirm',
      ask: { kind: 'deleteSession', id: 's1', keptLevelUps: false },
    });
  });

  it('deletes a workout once confirmed', () => {
    const s = setup();
    begun(s);
    s.shell.workout.send({ type: 'hit' });
    s.shell.sheet.finishWorkout();
    const id = state(s).data.sessions[0]?.id ?? '';
    s.shell.sheet.deleteSession(id);
    assert.deepEqual([state(s).data.sessions, state(s).toast?.text], [[], 'Workout deleted']);
  });
});

describe('the shell of the screens', () => {
  it('shows a toast', () => {
    const s = setup();
    s.shell.settings.toast('Backup copied');
    assert.equal(state(s).toast?.text, 'Backup copied');
  });

  it('plays the chime to test the sound and reports the speaker state', () => {
    const s = setup();
    assert.deepEqual([s.shell.settings.testSound(), s.played], ['running', ['chime']]);
  });

  it('opens a tab at its top', () => {
    const s = setup();
    s.shell.pickTab('progress');
    assert.deepEqual([state(s).tab, s.clock.scrolled], ['progress', 1]);
  });

  it('checks for a draft when Today opens', () => {
    const s = setup();
    s.drafts.draft = start(defaultState(), T0);
    s.shell.pickTab('today');
    assert.equal(state(s).hasDraft, true);
  });

  it('opens a Progress section at its top', () => {
    const s = setup();
    s.shell.progress.pickSection('history');
    assert.deepEqual([state(s).progTab, s.clock.scrolled], ['history', 1]);
  });

  it('picks a day on Today', () => {
    const s = setup();
    s.shell.today.pickDay(2);
    assert.equal(state(s).dayIdx, 2);
  });

  it('opens an exercise from Today', () => {
    const s = setup();
    s.shell.today.openExercise('pushup', 'pushup.full');
    assert.deepEqual(state(s).sheet, {
      kind: 'exercise',
      slot: 'pushup',
      ctx: 'home',
      lvlId: 'pushup.full',
    });
  });

  it('opens a warm-up item of the day', () => {
    const s = setup();
    s.shell.today.openWarmup('shoulder');
    const sheet = state(s).sheet;
    assert.equal(sheet?.kind === 'warm' ? sheet.item.id : null, 'shoulder');
  });

  it('opens no warm-up item the day does not have', () => {
    const s = setup();
    s.shell.today.openWarmup('nothing');
    assert.equal(state(s).sheet, null);
  });

  it('saves the level picked on the exercise sheet', () => {
    const s = setup();
    s.shell.today.openExercise('pushup');
    s.shell.sheet.pickLevel('pushup', 2);
    assert.equal(s.saved.at(-1)?.levels.pushup.idx, 2);
  });

  it('saves the variation picked on the exercise sheet', () => {
    const s = setup();
    s.shell.today.openExercise('core_ae');
    s.shell.sheet.pickPath('core_ae', 'hlr');
    assert.equal(s.saved.at(-1)?.levels.core_ae.path, 'hlr');
  });

  it('changes the level in the workout the sheet was opened from', () => {
    const s = setup();
    begun(s);
    s.shell.workout.openExercise('pushup');
    s.shell.sheet.pickLevel('pushup', 2);
    assert.equal(state(s).workout?.logged.pushup?.level.name, 'Full push-up');
  });

  it('leaves the workout in progress as it is for a sheet opened from Today', () => {
    const s = setup();
    begun(s);
    s.shell.today.openExercise('pushup');
    s.shell.sheet.pickLevel('pushup', 2);
    assert.notEqual(state(s).workout?.logged.pushup?.level.name, 'Full push-up');
  });

  it('closes the sheet', () => {
    const s = setup();
    s.shell.settings.askStartOver();
    s.shell.sheet.close();
    assert.equal(state(s).sheet, null);
  });
});

describe('the browser coming back to the app', () => {
  it('moves the workout on when the page shows again', () => {
    const s = setup();
    begun(s);
    s.shell.workout.send({ type: 'hit' });
    s.clock.now = T0 + 10 * 60_000;
    s.shell.visible();
    assert.equal(state(s).workout?.phase, 'set');
  });

  it('wakes the speaker when the page shows again during a workout', () => {
    const s = setup();
    begun(s);
    const woken = s.clock.woken;
    s.shell.visible();
    assert.equal(s.clock.woken, woken + 1);
  });

  it('checks for a draft when the page shows again with no workout', () => {
    const s = setup();
    s.drafts.draft = start(defaultState(), T0);
    s.shell.visible();
    assert.equal(state(s).hasDraft, true);
  });

  it('checks for a draft another tab changed', () => {
    const s = setup();
    s.drafts.draft = start(defaultState(), T0);
    s.shell.storageChanged();
    assert.equal(state(s).hasDraft, true);
  });

  it('leaves the draft of the workout in progress alone when another tab changes', () => {
    const s = setup();
    s.shell.today.start();
    s.drafts.draft = null;
    s.shell.storageChanged();
    assert.equal(state(s).hasDraft, true);
  });

  it('wakes the speaker on a tap during a workout', () => {
    const s = setup();
    s.shell.today.start();
    s.shell.tapped();
    assert.equal(s.clock.woken, 2);
  });

  it('leaves the speaker asleep on a tap with no workout', () => {
    const s = setup();
    s.shell.tapped();
    assert.equal(s.clock.woken, 0);
  });
});
