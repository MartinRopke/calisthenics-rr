import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { currentLevel, ladderOf } from '../../../src/exercises/index.ts';
import { prescribe } from '../../../src/progression/index.ts';
import { finishWorkout } from '../../../src/workout/index.js';
import { applyFinish, defaultState } from '../../../src/history/index.js';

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

describe('level promotion', () => {
  it('moves up a level at 3x8 and restarts at 3x5', () => {
    const s = defaultState();
    const r = finish(s, mkW(s, { pushup: [8, 8, 8] }), '2026-11-16', 0);
    assert.equal(r.promotions.length, 1);
    assert.equal(currentLevel(s, 'pushup').name, 'Pseudo planche push-up');
    assert.deepEqual(prescribe(s, 'pushup').targets, [5, 5, 5]);
    assert.equal(r.session.entries.pushup.promotedTo, 'Pseudo planche push-up');
  });

  it('does not promote past the last step of a ladder', () => {
    const s = defaultState();
    s.levels.pushup.idx = 4;
    const r = finish(s, mkW(s, { pushup: [8, 8, 8] }), '2026-11-16', 0);
    assert.equal(r.promotions.length, 0);
    assert.equal(s.levels.pushup.idx, 4);
  });

  it('progresses holds from 10 s in 5 s steps and promotes at 30 s', () => {
    const s = defaultState();
    finish(s, mkW(s, { dip: [10, 10, 10] }), '2026-11-16', 0);
    assert.deepEqual(prescribe(s, 'dip').targets, [15, 15, 15]);
    finish(s, mkW(s, { dip: [15, 15, 15] }), '2026-11-18', 0);
    finish(s, mkW(s, { dip: [20, 20, 20] }), '2026-11-20', 0);
    finish(s, mkW(s, { dip: [25, 25, 25] }), '2026-11-23', 0);
    assert.deepEqual(prescribe(s, 'dip').targets, [30, 30, 30]);
    const r = finish(s, mkW(s, { dip: [30, 30, 30] }), '2026-11-25', 0);
    assert.equal(currentLevel(s, 'dip').name, 'Negative dips');
    assert.equal(r.promotions.length, 1);
  });

  it('uses a rep range of 8 to 12 for core and promotes at 12', () => {
    const s = defaultState();
    s.levels.core_ex.idx = 0;
    finish(s, mkW(s, { core_ex: [12, 12, 12] }), '2026-11-16', 0);
    assert.equal(currentLevel(s, 'core_ex').name, 'Arch body hold');
  });
});

describe('finishing a workout', () => {
  it('returns the session, the levels and the promotions without touching the state', () => {
    const s = defaultState();
    const before = JSON.stringify(s);
    const r = finishWorkout(s, mkW(s, { pushup: [8, 8, 8], row: [5, 5, 5] }), '2026-11-16', 60);
    assert.equal(JSON.stringify(s), before);
    assert.equal(r.session.date, '2026-11-16');
    assert.equal(r.session.durationSec, 60);
    assert.deepEqual(Object.keys(r.session.entries).sort(), ['pushup', 'row']);
    assert.equal(r.levels.pushup.idx, s.levels.pushup.idx + 1);
    assert.equal(r.levels.row.idx, s.levels.row.idx);
    assert.deepEqual(r.promotions, [
      { slot: 'pushup', from: 'Diamond push-up', to: 'Pseudo planche push-up' },
    ]);
  });

  it('returns no session when no set was logged', () => {
    const s = defaultState();
    const r = finishWorkout(s, mkW(s, { pushup: [], row: [] }), '2026-11-16', 60);
    assert.equal(r.session, null);
    assert.deepEqual(r.promotions, []);
    assert.deepEqual(r.levels, s.levels);
  });

  it('gives no promotion at the top of a ladder', () => {
    const s = defaultState();
    s.levels.pushup.idx = ladderOf(s, 'pushup').length - 1;
    const r = finishWorkout(s, mkW(s, { pushup: [8, 8, 8] }), '2026-11-16', 0);
    assert.deepEqual(r.promotions, []);
    assert.equal(r.levels.pushup.idx, s.levels.pushup.idx);
  });
});
