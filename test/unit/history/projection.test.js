import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { prescribe } from '../../../src/progression/index.ts';
import { finishWorkout } from '../../../src/workout/index.js';
import { applyFinish, defaultState, projectWorkouts } from '../../../src/history/index.js';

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

describe('projected workouts', () => {
  it('projects the next Monday, Wednesday and Friday with rising targets', () => {
    const s = defaultState();
    const p = projectWorkouts(s, '2026-11-16', 3); // WHY: a Monday with no workout done, so today is simulated and left out of the list.
    assert.deepEqual(
      p.map((x) => x.date),
      ['2026-11-18', '2026-11-20', '2026-11-23']
    );
    const row = (x) => x.items.find((i) => i.slot === 'row').targets;
    assert.deepEqual(row(p[0]), [6, 6, 6]);
    assert.deepEqual(row(p[1]), [7, 7, 7]);
    assert.equal(s.sessions.length, 0); // WHY: the real state stays untouched.
    const q = projectWorkouts(s, '2026-11-17', 1); // WHY: a Tuesday, so the list starts on Wednesday and today is not simulated.
    assert.equal(q[0].date, '2026-11-18');
    assert.deepEqual(row(q[0]), [5, 5, 5]);
  });

  it('flags a level up in the projection and restarts at 3x5', () => {
    const s = defaultState();
    finish(s, mkW(s, { pushup: [7, 7, 7] }), '2026-11-14', 0);
    const p = projectWorkouts(s, '2026-11-16', 2);
    assert.equal(p[0].items.find((i) => i.slot === 'pushup').promotedTo, undefined);
    const pp = projectWorkouts(s, '2026-11-17', 3);
    const lv = pp.map((x) => x.items.find((i) => i.slot === 'pushup'));
    assert.ok(lv.some((i) => i.promotedTo));
  });
});

describe('projected workouts: what changed', () => {
  const TODAY = '2026-11-18'; // WHY: a Wednesday, so today's workout is planned and the next one is Friday.
  const item = (out, slot) => out.find((i) => i.slot === slot);

  it('flags raised targets against the workout before, and keeps the old ones', () => {
    const s = defaultState();
    const out = projectWorkouts(s, TODAY, 2);
    const row = item(out[0].items, 'pushup');
    assert.equal(row.change, 'targets');
    assert.deepEqual(row.prev.targets, [5, 5, 5]);
    assert.deepEqual(row.targets, [6, 6, 6]);
  });

  it('flags a new level and names the one it replaces', () => {
    const s = defaultState();
    finish(s, mkW(s, { pushup: [5, 5, 5] }), '2026-11-09', 0);
    finish(s, mkW(s, { pushup: [6, 6, 6] }), '2026-11-11', 0);
    finish(s, mkW(s, { pushup: [7, 7, 7] }), '2026-11-13', 0); // WHY: targets are now 8, 8, 8.
    const out = projectWorkouts(s, TODAY, 2); // WHY: today hits 8 and moves up
    const row = item(out[0].items, 'pushup');
    assert.equal(row.change, 'level');
    assert.equal(row.prev.name, 'Diamond push-up');
    assert.deepEqual(row.targets, [5, 5, 5]);
  });

  it('compares each projected workout with the one right before it', () => {
    const s = defaultState();
    const out = projectWorkouts(s, TODAY, 3);
    assert.deepEqual(item(out[1].items, 'pushup').prev.targets, [6, 6, 6]);
    assert.deepEqual(item(out[1].items, 'pushup').targets, [7, 7, 7]);
  });

  it('reports no change when nothing differs from the workout before', () => {
    const s = defaultState();
    s.levels.pushup.idx = 4; // WHY: the last step of its ladder never promotes, so at 8 reps nothing moves.
    finish(s, mkW(s, { pushup: [5, 5, 5] }), '2026-11-09', 0);
    finish(s, mkW(s, { pushup: [6, 6, 6] }), '2026-11-11', 0);
    finish(s, mkW(s, { pushup: [7, 7, 7] }), '2026-11-13', 0);
    finish(s, mkW(s, { pushup: [8, 8, 8] }), '2026-11-14', 0);
    const out = projectWorkouts(s, TODAY, 2);
    assert.equal(item(out[0].items, 'pushup').change, null);
  });
});
