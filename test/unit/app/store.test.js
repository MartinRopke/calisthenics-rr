import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { start } from '../../../src/workout/index.ts';
import { applyFinish, defaultState } from '../../../src/history/index.ts';
import { createAppStore, initialState, reduce } from '../../../src/app/store.ts';

const T0 = new Date('2026-11-16T10:00:00').getTime(); // WHY: a Monday.
const fresh = () => initialState(defaultState());
const next = (s, action) => reduce(s, action).state;
const withWorkout = (s = fresh()) =>
  next(s, { type: 'workoutStarted', workout: start(s.data, T0), now: T0 });
const event = (type) => ({ type: 'workoutEvent', event: { type }, now: T0, quiet: false });
const tick = (now) => ({ type: 'workoutEvent', event: { type: 'tick' }, now, quiet: true });
const loggedOneSet = () => next(next(withWorkout(), event('begin')), event('hit'));

describe('the app store', () => {
  it('starts on the Today tab with no workout and no sheet', () => {
    const s = createAppStore(fresh()).getState();
    assert.deepEqual([s.tab, s.workout, s.sheet], ['today', null, null]);
  });

  it('says the history is loading until the storage reports where it saved', () => {
    const loading = fresh();
    assert.equal(loading.sync, 'loading');
    assert.equal(next(loading, { type: 'syncChanged', sync: 'local' }).sync, 'local');
  });

  it('opens Progress on the overview', () => {
    assert.equal(fresh().progTab, 'overview');
  });

  it('hands the new state to every listener after a change', () => {
    const store = createAppStore(fresh());
    const seen = [];
    store.subscribe((s, prev) => seen.push([prev.tab, s.tab]));
    store.dispatch({ type: 'tab', tab: 'progress' });
    assert.deepEqual(seen, [['today', 'progress']]);
  });

  it('stays quiet when an action changes nothing', () => {
    const store = createAppStore(fresh());
    let calls = 0;
    store.subscribe(() => calls++);
    store.dispatch({ type: 'workoutEvent', event: { type: 'begin' }, now: T0, quiet: false });
    assert.equal(calls, 0);
  });

  it('keeps the same state when the picked tab is already open', () => {
    const s = fresh();
    assert.equal(next(s, { type: 'tab', tab: 'today' }), s);
  });

  it('keeps the same state when no sheet is open to close', () => {
    const s = fresh();
    assert.equal(next(s, { type: 'sheet', sheet: null }), s);
  });

  it.each([
    ['Progress view', { type: 'progTab', progTab: 'overview' }],
    ['day', { type: 'pickDay', dayIdx: 0 }],
    ['paused workout', { type: 'draftChanged', hasDraft: false }],
  ])('keeps the same state when the same %s is picked', (_name, action) => {
    const s = fresh();
    assert.equal(next(s, action), s);
  });

  it('keeps the same state when the history did not change', () => {
    const s = fresh();
    assert.equal(next(s, { type: 'historyChanged', data: s.data }), s);
  });

  it('stops calling a listener once it unsubscribes', () => {
    const store = createAppStore(fresh());
    let calls = 0;
    const off = store.subscribe(() => calls++);
    off();
    store.dispatch({ type: 'tab', tab: 'settings' });
    assert.equal(calls, 0);
  });

  it('returns the sounds of a workout event to the caller', () => {
    const store = createAppStore(withWorkout());
    assert.deepEqual(store.dispatch(event('warmNext')).sounds, ['chime']);
  });

  it('returns no sounds for an action outside the workout', () => {
    const store = createAppStore(fresh());
    assert.deepEqual(store.dispatch({ type: 'tab', tab: 'progress' }), {
      sounds: [],
      finished: null,
    });
  });
});

describe('navigation, the sheet and the history', () => {
  it('switches the Progress view', () => {
    assert.equal(next(fresh(), { type: 'progTab', progTab: 'history' }).progTab, 'history');
  });

  it('knows of no paused workout until the shell reports one', () => {
    assert.equal(fresh().hasDraft, false);
    assert.equal(next(fresh(), { type: 'draftChanged', hasDraft: true }).hasDraft, true);
  });

  it('remembers the picked day', () => {
    assert.equal(next(fresh(), { type: 'pickDay', dayIdx: 2 }).dayIdx, 2);
  });

  it('opens a sheet', () => {
    const sheet = { kind: 'warm', id: 'arm-circles' };
    assert.deepEqual(next(fresh(), { type: 'sheet', sheet }).sheet, sheet);
  });

  it('closes the sheet', () => {
    const open = next(fresh(), { type: 'sheet', sheet: { kind: 'warm', id: 'arm-circles' } });
    assert.equal(next(open, { type: 'sheet', sheet: null }).sheet, null);
  });

  it('leaves the previous state untouched', () => {
    const s = fresh();
    next(s, { type: 'tab', tab: 'settings' });
    assert.equal(s.tab, 'today');
  });

  it('shows a toast', () => {
    assert.equal(
      next(fresh(), { type: 'toast', text: 'Squat skipped today' }).toast?.text,
      'Squat skipped today'
    );
  });

  it('shows the same text again as a new toast', () => {
    const once = next(fresh(), { type: 'toast', text: 'Backup copied' });
    const twice = next(once, { type: 'toast', text: 'Backup copied' });
    assert.notEqual(twice.toast?.id, once.toast?.id);
  });

  it('hides the toast it shows', () => {
    const shown = next(fresh(), { type: 'toast', text: 'Backup copied' });
    assert.equal(next(shown, { type: 'toastHidden', id: shown.toast?.id }).toast, null);
  });

  it('keeps a newer toast when an older one times out', () => {
    const first = next(fresh(), { type: 'toast', text: 'Backup copied' });
    const second = next(first, { type: 'toast', text: 'Workout deleted' });
    assert.equal(
      next(second, { type: 'toastHidden', id: first.toast?.id }).toast?.text,
      'Workout deleted'
    );
  });

  it('takes the changed history', () => {
    const data = { ...defaultState(), sessions: [{ id: 'a' }] };
    assert.equal(next(fresh(), { type: 'historyChanged', data }).data, data);
  });
});

describe('the workout in progress', () => {
  it('starts a workout', () => {
    assert.equal(withWorkout().workout.phase, 'warmup');
  });

  it('keeps the time the workout started as the time it shows', () => {
    assert.equal(withWorkout().lastEventAt, T0);
  });

  it('keeps the time of the last workout event as the time it shows', () => {
    assert.equal(next(withWorkout(), tick(T0 + 5_000)).lastEventAt, T0 + 5_000);
  });

  it('clears the summary of the last workout on a new start', () => {
    const done = next(loggedOneSet(), event('finish'));
    assert.equal(withWorkout(done).summary, null);
  });

  it('moves the workout with advance', () => {
    assert.equal(next(withWorkout(), event('begin')).workout.phase, 'set');
  });

  it('ignores a workout event when no workout is open', () => {
    const s = fresh();
    assert.deepEqual(reduce(s, event('begin')), { state: s, sounds: [], finished: null });
  });

  it('saves a finished workout into the history', () => {
    assert.equal(next(loggedOneSet(), event('finish')).data.sessions.length, 1);
  });

  it('keeps the summary of a finished workout', () => {
    const step = reduce(loggedOneSet(), event('finish'));
    assert.deepEqual(step.state.summary, {
      entries: step.finished.session.entries,
      promotions: [],
      durationSec: 0,
    });
  });

  it('keeps an empty summary when a workout ends with no sets', () => {
    assert.deepEqual(next(withWorkout(), event('finish')).summary.entries, {});
  });

  it('closes the workout', () => {
    const s = next(next(withWorkout(), event('finish')), { type: 'workoutClosed' });
    assert.equal(s.workout, null);
  });

  it('drops the summary when the workout closes', () => {
    const s = next(next(loggedOneSet(), event('finish')), { type: 'workoutClosed' });
    assert.equal(s.summary, null);
  });
});

describe('when the workout screen redraws', () => {
  const redraws = (s, action, r) => reduce(s, action, r).state.workoutView - s.workoutView;
  const base = { phase: 'set', i: 1, side: 0, warmI: 4, warmEnd: 0, holdStart: 0, pausedAt: 0 };
  // WHY: a stand-in advance that turns the workout into the given one, to isolate each field.
  const into = (after) => ({ advance: () => ({ workout: after, sounds: [] }), applyFinish });
  const quietStep = (after, from = base) =>
    redraws({ ...fresh(), workout: from }, tick(T0), into(after));

  it('redraws when a workout starts', () => {
    assert.equal(redraws(fresh(), { type: 'workoutStarted', workout: base }), 1);
  });

  it('redraws when the workout closes', () => {
    assert.equal(redraws(withWorkout(), { type: 'workoutClosed' }), 1);
  });

  it('redraws on a tap', () => {
    assert.equal(redraws(withWorkout(), event('warmTimer')), 1);
  });

  it('redraws when the workout finishes', () => {
    assert.equal(redraws(withWorkout(), { ...event('finish'), quiet: true }), 1);
  });

  it('does not redraw on a tick that moves nothing', () => {
    assert.equal(redraws(next(withWorkout(), event('begin')), tick(T0 + 1000)), 0);
  });

  it('redraws on a tick that ends the rest', () => {
    assert.equal(redraws(loggedOneSet(), tick(T0 + 10 * 60 * 1000)), 1);
  });

  it('redraws on a tick that moves to the other side', () => {
    assert.equal(quietStep({ ...base, side: 1 }), 1);
  });

  it('redraws on a tick that moves to the next warm-up item', () => {
    assert.equal(quietStep({ ...base, warmI: 5 }), 1);
  });

  it('redraws on a tick that starts or stops a warm-up timer', () => {
    assert.equal(quietStep({ ...base, warmEnd: T0 }), 1);
  });

  it('redraws on a tick that starts or stops a hold', () => {
    assert.equal(quietStep({ ...base, holdStart: T0 }), 1);
  });

  it('redraws on a tick that pauses', () => {
    assert.equal(quietStep({ ...base, pausedAt: T0 }), 1);
  });

  it('does not redraw when only a running timer moves its end', () => {
    assert.equal(quietStep({ ...base, warmEnd: T0 + 20000 }, { ...base, warmEnd: T0 }), 0);
  });
});
