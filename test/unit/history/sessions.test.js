import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { currentLevel } from '../../../src/exercises/index.ts';
import { prescribe } from '../../../src/progression/index.ts';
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
describe('starting state', () => {
  it('matches the training plan', () => {
    const s = defaultState();
    assert.equal(currentLevel(s, 'pushup').name, 'Diamond push-up');
    assert.equal(currentLevel(s, 'row').name, 'Incline row');
    assert.equal(currentLevel(s, 'squat').name, 'Squat');
    assert.equal(currentLevel(s, 'pullup').name, 'Scapular pulls');
    assert.equal(currentLevel(s, 'dip').name, 'Parallel bar support hold');
    assert.equal(currentLevel(s, 'core_ar').name, 'Assisted knee Copenhagen plank');
  });
});

describe('applying a finished workout', () => {
  it('applying the result adds the session in date order and takes the levels', () => {
    const s = defaultState();
    const later = finishWorkout(s, mkW(s, { pushup: [8, 8, 8] }), '2026-11-18', 0);
    const s2 = applyFinish(s, later);
    const earlier = finishWorkout(s2, mkW(s2, { row: [5, 5, 5] }), '2026-11-16', 0);
    const s3 = applyFinish(s2, earlier);
    assert.deepEqual(
      s3.sessions.map((x) => x.date),
      ['2026-11-16', '2026-11-18']
    );
    assert.equal(s3.levels.pushup.idx, s.levels.pushup.idx + 1);
    assert.equal(s.sessions.length, 0);
    assert.deepEqual(
      applyFinish(s, { session: null, levels: s.levels, promotions: [] }).sessions,
      []
    );
  });
});

describe('applying a finished workout to a state that changed meanwhile', () => {
  it('keeps level changes made after the workout started and applies only the promotions', () => {
    const s = defaultState();
    const r = finishWorkout(s, mkW(s, { pushup: [8, 8, 8] }), '2026-11-16', 0);
    const changed = { ...s, levels: { ...s.levels, squat: { ...s.levels.squat, idx: 4 } } };
    const after = applyFinish(changed, r);
    assert.equal(after.levels.squat.idx, 4);
    assert.equal(after.levels.pushup.idx, s.levels.pushup.idx + 1);
  });
});
