import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { advance, start } from '../../../src/workout/index.ts';
import { defaultState } from '../../../src/history/index.ts';
import { T0, begun, setup, state } from './shell-setup.ts';

describe('starting and resuming a workout', () => {
  it('opens a new workout', () => {
    const s = setup();
    s.shell.today.start();
    assert.equal(state(s).workout?.phase, 'warmup');
  });

  it('keeps a new workout as a draft at once', () => {
    const s = setup();
    s.shell.today.start();
    assert.equal(s.drafts.draft?.startedAt, T0);
  });

  it('reports the draft to the Today screen', () => {
    const s = setup();
    s.shell.today.start();
    assert.equal(state(s).hasDraft, true);
  });

  it('wakes the speaker on a new workout', () => {
    const s = setup();
    s.shell.today.start();
    assert.equal(s.clock.woken, 1);
  });

  it('continues the workout kept as a draft', () => {
    const s = setup();
    s.drafts.draft = advance(start(defaultState(), T0), { type: 'begin' }, T0).workout;
    s.shell.today.resume();
    assert.equal(state(s).workout?.phase, 'set');
  });

  it('moves past a rest that ran out while the app was away', () => {
    const s = setup();
    const set = advance(start(defaultState(), T0), { type: 'begin' }, T0).workout;
    s.drafts.draft = advance(set, { type: 'hit' }, T0).workout;
    s.clock.now = T0 + 10 * 60_000;
    s.shell.today.resume();
    assert.equal(state(s).workout?.phase, 'set');
  });

  it('forgets a draft that is gone when asked to continue it', () => {
    const s = setup();
    s.store.dispatch({ type: 'draftChanged', hasDraft: true });
    s.shell.today.resume();
    assert.deepEqual([state(s).workout, state(s).hasDraft], [null, false]);
  });

  it('discards the draft from the Today screen', () => {
    const s = setup();
    s.shell.today.start();
    s.shell.workout.close();
    s.shell.today.discardDraft();
    assert.deepEqual([s.drafts.draft, state(s).hasDraft], [null, false]);
  });
});

describe('the workout in progress', () => {
  it('plays the sounds of a step', () => {
    const s = setup();
    s.shell.today.start();
    s.shell.workout.send({ type: 'warmNext' });
    assert.deepEqual(s.played, ['chime']);
  });

  it('keeps the draft when the screen moves', () => {
    const s = setup();
    s.shell.today.start();
    s.shell.workout.send({ type: 'warmNext' });
    assert.equal(s.drafts.draft?.warmI, 1);
  });

  it('moves the timers on each tick', () => {
    const s = setup();
    begun(s);
    s.clock.now = T0 + 1_000;
    s.shell.tick();
    assert.equal(state(s).lastEventAt, T0 + 1_000);
  });

  it('does not keep the draft again on a tick that moves nothing', () => {
    const s = setup();
    begun(s);
    const saves = s.drafts.saves;
    s.clock.now = T0 + 1_000;
    s.shell.tick();
    assert.equal(s.drafts.saves, saves);
  });

  it('wakes a speaker the browser suspended on a tick', () => {
    const s = setup();
    begun(s);
    s.clock.audio = 'suspended';
    const woken = s.clock.woken;
    s.shell.tick();
    assert.equal(s.clock.woken, woken + 1);
  });

  // WHY: a key press fires no tap, and a timer started from the keyboard still needs its beeps.
  it('wakes the speaker on each button of the workout', () => {
    const s = setup();
    s.shell.today.start();
    s.shell.workout.send({ type: 'warmNext' });
    assert.equal(s.clock.woken, 2);
  });

  it('leaves the timers of a paused workout alone', () => {
    const s = setup();
    begun(s);
    s.shell.workout.send({ type: 'hit' });
    s.shell.workout.send({ type: 'pause' });
    s.clock.now = T0 + 5_000;
    s.shell.tick();
    assert.equal(state(s).lastEventAt, T0);
  });

  it('does nothing on a tick with no workout', () => {
    const s = setup();
    s.shell.tick();
    assert.equal(state(s).lastEventAt, 0);
  });

  it('opens how to do the exercise over the workout', () => {
    const s = setup();
    begun(s);
    s.shell.workout.openExercise('squat');
    assert.deepEqual(state(s).sheet, {
      kind: 'exercise',
      slot: 'squat',
      ctx: 'workout',
      lvlId: '',
    });
  });

  it('says which exercise was skipped', () => {
    const s = setup();
    begun(s);
    s.shell.workout.skipExercise('squat');
    assert.equal(state(s).toast?.text, 'Squat skipped today');
  });

  it('says nothing when skipping the last exercise ends the workout', () => {
    const s = setup();
    begun(s);
    for (const slot of ['squat', 'hinge', 'row', 'pushup', 'core_ae', 'core_ar'] as const)
      s.shell.workout.skipExercise(slot);
    s.store.dispatch({ type: 'toastHidden', id: state(s).toast?.id ?? 0 });
    s.shell.workout.skipExercise('core_ex');
    assert.equal(state(s).toast, null);
  });

  it('swaps a warm-up item in the history', () => {
    const s = setup();
    s.shell.today.start();
    s.shell.workout.swapWarmup('shoulder', 'shoulder_wall');
    assert.deepEqual(state(s).data.settings.warmAlt, { shoulder: 'shoulder_wall' });
  });

  it('swaps a warm-up item in the workout in progress', () => {
    const s = setup();
    s.shell.today.start();
    s.shell.workout.swapWarmup('shoulder', 'shoulder_wall');
    assert.equal(state(s).workout?.warmup[0]?.id, 'shoulder_wall');
  });

  it('asks before leaving a workout with sets done', () => {
    const s = setup();
    begun(s);
    s.shell.workout.send({ type: 'hit' });
    s.shell.workout.askLeave();
    assert.deepEqual(state(s).sheet, {
      kind: 'confirm',
      ask: { kind: 'leaveWorkout', logged: true },
    });
  });

  it('closes the summary', () => {
    const s = setup();
    begun(s);
    s.shell.sheet.finishWorkout();
    s.shell.workout.close();
    assert.equal(state(s).workout, null);
  });
});

describe('the answers to leaving a workout', () => {
  it('save the sets done and show the summary', () => {
    const s = setup();
    begun(s);
    s.shell.workout.send({ type: 'hit' });
    s.shell.sheet.finishWorkout();
    assert.deepEqual([state(s).workout?.phase, s.saved.at(-1)?.sessions.length], ['summary', 1]);
  });

  it('drop the draft of a finished workout', () => {
    const s = setup();
    begun(s);
    s.shell.sheet.finishWorkout();
    assert.equal(s.drafts.draft, null);
  });

  it('close the confirmation of a finished workout', () => {
    const s = setup();
    begun(s);
    s.shell.workout.askLeave();
    s.shell.sheet.finishWorkout();
    assert.equal(state(s).sheet, null);
  });

  it('keep the workout to continue later', () => {
    const s = setup();
    begun(s);
    s.shell.sheet.leaveWorkout();
    assert.deepEqual([state(s).workout, s.drafts.draft?.phase], [null, 'set']);
  });

  it('discard the workout', () => {
    const s = setup();
    begun(s);
    s.shell.sheet.discardWorkout();
    assert.deepEqual([state(s).workout, s.drafts.draft], [null, null]);
  });
});
