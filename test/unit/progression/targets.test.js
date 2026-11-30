import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { prescribe, setResult, targetsFor } from '../../../src/progression/index.ts';
import { finishWorkout } from '../../../src/workout/index.ts';
import { applyFinish, defaultState } from '../../../src/history/index.ts';

const mkW = (state, sets) => {
  const logged = {};
  Object.keys(sets).forEach((s) => {
    const p = prescribe(state, s);
    logged[s] = { levelId: p.level.id, sets: sets[s], targets: p.targets };
  });
  return { startedAt: 1, logged, warmDone: 4 };
};
// WHY: applies the result to `state` in place, as the shell does.
const finish = (state, W, date, dur) => {
  const r = finishWorkout(state, W, date, dur);
  Object.assign(state, applyFinish(state, r));
  return r;
};

describe('target progression', () => {
  it('starts every set at the minimum on the first time at a level', () => {
    const s = defaultState();
    assert.deepEqual(prescribe(s, 'pushup').targets, [5, 5, 5]);
    assert.deepEqual(prescribe(s, 'dip').targets, [10, 10, 10]);
    assert.deepEqual(prescribe(s, 'core_ae').targets, [10, 10, 10]);
    assert.deepEqual(prescribe(s, 'core_ex').targets, [8, 8, 8]);
  });

  it('adds one rep per set when every set hit its target', () => {
    const s = defaultState();
    finish(s, mkW(s, { pushup: [5, 5, 5] }), '2026-11-16', 3000);
    assert.deepEqual(prescribe(s, 'pushup').targets, [6, 6, 6]);
  });

  it('ignores reps above the target: only hitting it matters', () => {
    const s = defaultState();
    finish(s, mkW(s, { pushup: [7, 6, 5] }), '2026-11-16', 3000); // WHY: targets 5, 5, 5.
    assert.deepEqual(prescribe(s, 'pushup').targets, [6, 6, 6]);
  });

  it('ignores a big hold overshoot (30, 15, 15 against 10, 10, 10)', () => {
    const s = defaultState();
    finish(s, mkW(s, { dip: [30, 15, 15] }), '2026-11-16', 0);
    assert.deepEqual(prescribe(s, 'dip').targets, [15, 15, 15]);
  });

  it('repeats the same targets when any target was missed', () => {
    const s = defaultState();
    finish(s, mkW(s, { pushup: [5, 5, 5] }), '2026-11-16', 0);
    finish(s, mkW(s, { pushup: [6, 5, 4] }), '2026-11-18', 0); // WHY: targets 6, 6, 6, did 6, 5, 4.
    assert.deepEqual(prescribe(s, 'pushup').targets, [6, 6, 6]);
  });

  it('never lowers a target, even when a set was far below it', () => {
    const s = defaultState();
    finish(s, mkW(s, { dip: [10, 10, 10] }), '2026-11-16', 0);
    finish(s, mkW(s, { dip: [15, 15, 15] }), '2026-11-18', 0);
    finish(s, mkW(s, { dip: [5, 15, 15] }), '2026-11-20', 0); // WHY: targets 20, 20, 20.
    assert.deepEqual(prescribe(s, 'dip').targets, [20, 20, 20]);
  });

  it('never goes above 8 reps', () => {
    const level = { lo: 5, hi: 8, step: 1 };
    const last = { entry: { sets: [8, 8, 8], targets: [8, 8, 8] } };
    assert.deepEqual(targetsFor(level, last), [8, 8, 8]);
  });

  it('does not promote or count as clean when a set is missing', () => {
    const s = defaultState();
    const r = finish(s, mkW(s, { pushup: [8, 8] }), '2026-11-16', 0);
    assert.equal(r.promotions.length, 0);
    assert.deepEqual(prescribe(s, 'pushup').targets, [5, 5, 5]);
  });

  it('does not create an entry for an exercise with no sets', () => {
    const s = defaultState();
    const r = finish(s, mkW(s, { pushup: [], row: [5, 5, 5] }), '2026-11-16', 0);
    assert.ok(!r.session.entries.pushup);
    assert.ok(r.session.entries.row);
  });
});

describe('last workout at the level', () => {
  const pushupLevel = (s) => prescribe(s, 'pushup').level.id;
  const session = (date, entry) => ({
    id: date + entry.sets.join(''),
    date,
    entries: { pushup: entry },
  });

  it('marks the first time at a level', () => {
    const s = defaultState();
    assert.equal(prescribe(s, 'pushup').first, true);
    finish(s, mkW(s, { pushup: [5, 5, 5] }), '2026-11-16', 0);
    assert.equal(prescribe(s, 'pushup').first, false);
  });

  it('skips workouts without entries or without sets', () => {
    const s = defaultState();
    s.sessions = [
      { id: 'a', date: '2026-11-16' },
      { id: 'b', date: '2026-11-18', entries: { pushup: { levelId: pushupLevel(s) } } },
    ];
    assert.equal(prescribe(s, 'pushup').first, true);
  });

  it('follows the latest workout even when the list is out of order', () => {
    const s = defaultState();
    const levelId = pushupLevel(s);
    s.sessions = [
      session('2026-11-18', { levelId, sets: [6, 6, 6], targets: [6, 6, 6] }),
      session('2026-11-16', { levelId, sets: [5, 5, 5], targets: [5, 5, 5] }),
    ];
    assert.deepEqual(prescribe(s, 'pushup').targets, [7, 7, 7]);
  });

  it('follows the later of two workouts on the same day', () => {
    const s = defaultState();
    const levelId = pushupLevel(s);
    s.sessions = [
      session('2026-11-16', { levelId, sets: [5, 5, 5], targets: [5, 5, 5] }),
      session('2026-11-16', { levelId, sets: [6, 6, 6], targets: [6, 6, 6] }),
    ];
    assert.deepEqual(prescribe(s, 'pushup').targets, [7, 7, 7]);
  });

  it('counts only the first three sets', () => {
    const last = { entry: { sets: [5, 5, 5, 1], targets: [5, 5, 5, 5] } };
    assert.deepEqual(targetsFor({ lo: 5, hi: 8, step: 1 }, last), [6, 6, 6]);
  });

  it('builds on what was done when an old entry has no targets', () => {
    const last = { entry: { sets: [6, 6, 5] } };
    assert.deepEqual(targetsFor({ lo: 5, hi: 8, step: 1 }, last), [7, 7, 6]);
  });
});

describe('set result', () => {
  const reps = { lo: 5, hi: 8, step: 1 };
  const hold = { lo: 10, hi: 30, step: 5 };

  it('records exactly the target when the set was hit', () => {
    assert.equal(setResult(reps, 7, true), 7);
    assert.equal(setResult(hold, 20, true), 20);
  });

  it('records one step below the target when the set was missed', () => {
    assert.equal(setResult(reps, 7, false), 6);
    assert.equal(setResult(hold, 20, false), 15);
  });

  it('never records a negative value', () => {
    assert.equal(setResult({ lo: 0, hi: 8, step: 1 }, 0, false), 0);
  });

  it('a missed set stops the whole exercise from counting as clean', () => {
    const s = defaultState();
    const missed = setResult(reps, 5, false);
    finish(s, mkW(s, { pushup: [5, missed, 5] }), '2026-11-16', 0);
    assert.deepEqual(prescribe(s, 'pushup').targets, [5, 5, 5]);
  });
});
