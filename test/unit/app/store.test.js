import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { advance, start } from '../../../src/workout/index.js';
import { applyFinish, defaultState } from '../../../src/history/index.js';
import { createAppStore, initialState, reduce } from '../../../src/app/store.ts';

const T0 = new Date('2026-11-16T10:00:00').getTime(); // WHY: a Monday.
const rules = { advance, applyFinish };
const fresh = () => initialState(defaultState());
const next = (s, action) => reduce(s, action, rules).state;
const withWorkout = (s = fresh()) =>
  next(s, { type: 'workoutStarted', workout: start(s.data, T0) });
const event = (type, extra = {}) => ({
  type: 'workoutEvent',
  event: { type, ...extra },
  now: T0,
  quiet: false,
});
const tick = (now) => ({ type: 'workoutEvent', event: { type: 'tick' }, now, quiet: true });
const sessionsOf = (...ids) => ({ ...defaultState(), sessions: ids.map((id) => ({ id })) });

describe('the app store', () => {
  it('starts on the Today tab with no workout and no sheet', () => {
    const s = createAppStore(rules, fresh()).getState();
    assert.deepEqual([s.tab, s.workout, s.sheet], ['today', null, null]);
  });

  it('opens Progress on the overview', () => {
    assert.equal(fresh().progTab, 'overview');
  });

  it('returns no sounds for an action outside the workout', () => {
    const store = createAppStore(rules, fresh());
    assert.deepEqual(store.dispatch({ type: 'tab', tab: 'progress' }), {
      sounds: [],
      finished: null,
    });
  });

  it('hands the new state to every listener after a change', () => {
    const store = createAppStore(rules, fresh());
    const seen = [];
    store.subscribe((s, prev) => seen.push([prev.tab, s.tab]));
    store.dispatch({ type: 'tab', tab: 'progress' });
    assert.deepEqual(seen, [['today', 'progress']]);
  });

  it('stays quiet when an action changes nothing', () => {
    const store = createAppStore(rules, fresh());
    let calls = 0;
    store.subscribe(() => calls++);
    store.dispatch({
      type: 'setPath',
      slot: 'squat',
      path: store.getState().data.levels.squat.path,
    });
    assert.equal(calls, 0);
  });

  it('stops calling a listener once it unsubscribes', () => {
    const store = createAppStore(rules, fresh());
    let calls = 0;
    const off = store.subscribe(() => calls++);
    off();
    store.dispatch({ type: 'tab', tab: 'settings' });
    assert.equal(calls, 0);
  });

  it('returns the sounds of a workout event to the caller', () => {
    const store = createAppStore(rules, withWorkout());
    assert.deepEqual(store.dispatch(event('warmNext')).sounds, ['chime']);
  });
});

describe('navigation and the sheet', () => {
  it('switches the Progress view', () => {
    assert.equal(next(fresh(), { type: 'progTab', progTab: 'history' }).progTab, 'history');
  });

  it('remembers the picked day', () => {
    assert.equal(next(fresh(), { type: 'pickDay', dayIdx: 2 }).dayIdx, 2);
  });

  it('opens and closes a sheet', () => {
    const sheet = { kind: 'warm', id: 'arm-circles' };
    const open = next(fresh(), { type: 'sheet', sheet });
    assert.deepEqual([open.sheet, next(open, { type: 'sheet', sheet: null }).sheet], [sheet, null]);
  });

  it('leaves the previous state untouched', () => {
    const s = fresh();
    next(s, { type: 'tab', tab: 'settings' });
    assert.equal(s.tab, 'today');
  });
});

describe('changes to the history', () => {
  it('replaces the history with loaded data', () => {
    const data = sessionsOf('a');
    assert.equal(next(fresh(), { type: 'data', data }).data, data);
  });

  it('moves an exercise to another level and keeps its path', () => {
    const s = next(fresh(), { type: 'setLevel', slot: 'squat', idx: 4 });
    assert.deepEqual(s.data.levels.squat, { ...fresh().data.levels.squat, idx: 4 });
  });

  it('ignores a level change for an unknown exercise', () => {
    const s = fresh();
    assert.equal(next(s, { type: 'setLevel', slot: 'nope', idx: 1 }), s);
  });

  it('starts a new path at its first level', () => {
    const s = next(fresh(), { type: 'setPath', slot: 'antiExt', path: 'rings' });
    assert.deepEqual(s.data.levels.antiExt, { path: 'rings', idx: 0 });
  });

  it('turns the dip on and off', () => {
    const on = next(fresh(), { type: 'toggle', key: 'hasDip' });
    assert.deepEqual(
      [on.data.settings.hasDip, next(on, { type: 'toggle', key: 'hasDip' }).data.settings.hasDip],
      [true, false]
    );
  });

  it('changes a rest time in steps of 15 seconds', () => {
    const s = next(fresh(), { type: 'adjustRest', key: 'restMain', d: -1 });
    assert.equal(s.data.settings.restMain, 75);
  });

  it('keeps a rest time at 30 seconds or more', () => {
    const s = next(fresh(), { type: 'adjustRest', key: 'restCore', d: -3 });
    assert.equal(s.data.settings.restCore, 30);
  });

  it('keeps a rest time at 300 seconds or less', () => {
    const s = next(fresh(), { type: 'adjustRest', key: 'restMain', d: 20 });
    assert.equal(s.data.settings.restMain, 300);
  });

  it('records a warm-up swap', () => {
    const s = next(fresh(), { type: 'warmSwap', base: 'band', alt: 'towel' });
    assert.deepEqual(s.data.settings.warmAlt, { band: 'towel' });
  });

  it('drops a warm-up swap when the original is picked again', () => {
    const swapped = next(fresh(), { type: 'warmSwap', base: 'band', alt: 'towel' });
    const s = next(swapped, { type: 'warmSwap', base: 'band', alt: '' });
    assert.deepEqual(s.data.settings.warmAlt, {});
  });

  it('keeps the swaps of other warm-up items', () => {
    const one = next(fresh(), { type: 'warmSwap', base: 'band', alt: 'towel' });
    const s = next(one, { type: 'warmSwap', base: 'other', alt: 'wall' });
    assert.deepEqual(s.data.settings.warmAlt, { band: 'towel', other: 'wall' });
  });

  it('deletes one workout from the history', () => {
    const s = next(fresh(), { type: 'data', data: sessionsOf('a', 'b') });
    assert.deepEqual(next(s, { type: 'deleteSession', id: 'a' }).data.sessions, [{ id: 'b' }]);
  });

  it('starts over with fresh data but keeps the equipment switches', () => {
    let s = next(fresh(), { type: 'toggle', key: 'hasBar' });
    s = next(s, { type: 'adjustRest', key: 'restMain', d: 2 });
    s = next(s, { type: 'reset', fresh: defaultState() });
    assert.deepEqual(s.data.settings, { ...defaultState().settings, hasBar: true });
  });
});

describe('the workout in progress', () => {
  it('starts a workout and clears the last summary', () => {
    const s = withWorkout();
    assert.deepEqual([s.workout.phase, s.summary], ['warmup', null]);
  });

  it('moves the workout with advance', () => {
    const s = next(withWorkout(), event('begin'));
    assert.equal(s.workout.phase, 'set');
  });

  it('redraws the workout on a tap', () => {
    const s = withWorkout();
    assert.equal(next(s, event('warmTimer')).workoutView, s.workoutView + 1);
  });

  it('does not redraw on a tick that moves nothing', () => {
    const s = next(withWorkout(), event('begin'));
    assert.equal(next(s, tick(T0 + 1000)).workoutView, s.workoutView);
  });

  it('redraws on a tick that ends the rest', () => {
    let s = next(withWorkout(), event('begin'));
    s = next(s, event('hit'));
    assert.equal(next(s, tick(T0 + 10 * 60 * 1000)).workoutView, s.workoutView + 1);
  });

  it('ignores a workout event when no workout is open', () => {
    const s = fresh();
    assert.deepEqual(reduce(s, event('begin'), rules), { state: s, sounds: [], finished: null });
  });

  it('saves a finished workout into the history', () => {
    let s = next(withWorkout(), event('begin'));
    s = next(s, event('hit'));
    s = next(s, event('finish'));
    assert.equal(s.data.sessions.length, 1);
  });

  it('keeps the summary of a finished workout', () => {
    let s = next(withWorkout(), event('begin'));
    s = next(s, event('hit'));
    const step = reduce(s, event('finish'), rules);
    assert.deepEqual(step.state.summary, {
      entries: step.finished.session.entries,
      promotions: [],
      durationSec: 0,
    });
  });

  it('keeps an empty summary when a workout ends with no sets', () => {
    const s = next(withWorkout(), event('finish'));
    assert.deepEqual(s.summary.entries, {});
  });

  it('redraws when the workout finishes', () => {
    const s = withWorkout();
    assert.equal(next(s, { ...event('finish'), quiet: true }).workoutView, s.workoutView + 1);
  });

  it('closes the workout', () => {
    const s = next(next(withWorkout(), event('finish')), { type: 'workoutClosed' });
    assert.deepEqual([s.workout, s.summary], [null, null]);
  });
});

describe('when the workout screen redraws', () => {
  const base = { phase: 'set', i: 1, side: 0, warmI: 4, warmEnd: 0, holdStart: 0, pausedAt: 0 };
  // WHY: a stand-in advance that turns the workout into the given one, to isolate each field.
  const into = (after) => ({ advance: () => ({ workout: after, sounds: [] }), applyFinish });
  const quietStep = (after) => {
    const s = { ...fresh(), workout: base };
    return reduce(s, tick(T0), into(after)).state.workoutView - s.workoutView;
  };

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
    const s = { ...fresh(), workout: { ...base, warmEnd: T0 } };
    const after = reduce(s, tick(T0), into({ ...base, warmEnd: T0 + 20000 })).state;
    assert.equal(after.workoutView, s.workoutView);
  });

  it('counts a started and a closed workout as redraws', () => {
    const started = withWorkout();
    const closed = next(started, { type: 'workoutClosed' });
    assert.deepEqual([started.workoutView, closed.workoutView], [1, 2]);
  });
});
