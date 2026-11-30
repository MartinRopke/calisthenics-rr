import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { currentLevel } from '../../../src/exercises/index.ts';
import { finishWorkout } from '../../../src/workout/index.ts';
import {
  applyFinish,
  defaultState,
  causedLevelUp,
  levelUps,
  seriesFor,
  recentRecords,
  sessionMinutes,
} from '../../../src/history/index.ts';
import type { State } from '../../../src/history/index.ts';
import { mkW } from '../finished-workouts.ts';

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
  it('adds the session in date order', () => {
    const s = defaultState();
    const s2 = applyFinish(s, finishWorkout(s, mkW(s, { pushup: [5, 5, 5] }), '2026-11-18', 0));
    const s3 = applyFinish(s2, finishWorkout(s2, mkW(s2, { row: [5, 5, 5] }), '2026-11-16', 0));
    assert.deepEqual(
      s3.sessions.map((x) => x.date),
      ['2026-11-16', '2026-11-18']
    );
  });

  it('takes the level of an exercise that moved up', () => {
    const s = defaultState();
    const after = applyFinish(s, finishWorkout(s, mkW(s, { pushup: [8, 8, 8] }), '2026-11-18', 0));
    assert.equal(after.levels.pushup.idx, s.levels.pushup.idx + 1);
  });

  it('leaves the given state untouched', () => {
    const s = defaultState();
    applyFinish(s, finishWorkout(s, mkW(s, { pushup: [8, 8, 8] }), '2026-11-18', 0));
    assert.deepEqual(s, defaultState());
  });

  it('adds nothing for a workout with no session', () => {
    const s = defaultState();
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

type Session = State['sessions'][number];
type Entries = Session['entries'];
const at = (id: string, date: string, entries: Entries = {}): Session => ({ id, date, entries });
const noResult = { session: null, levels: defaultState().levels, promotions: [] };

describe('order of the history', () => {
  it('sorts the workouts by date', () => {
    const s = { ...defaultState(), sessions: [at('b', '2026-11-18'), at('a', '2026-11-16')] };
    assert.deepEqual(
      applyFinish(s, noResult).sessions.map((x) => x.id),
      ['a', 'b']
    );
  });

  it('sorts two workouts on the same day by id', () => {
    const s = { ...defaultState(), sessions: [at('y', '2026-11-16'), at('x', '2026-11-16')] };
    assert.deepEqual(
      applyFinish(s, noResult).sessions.map((x) => x.id),
      ['x', 'y']
    );
  });

  it('keeps two workouts on the same day in id order', () => {
    const s = { ...defaultState(), sessions: [at('x', '2026-11-16'), at('y', '2026-11-16')] };
    assert.deepEqual(
      applyFinish(s, noResult).sessions.map((x) => x.id),
      ['x', 'y']
    );
  });

  it('leaves the order of the given history untouched', () => {
    const s = { ...defaultState(), sessions: [at('b', '2026-11-18'), at('a', '2026-11-16')] };
    applyFinish(s, noResult);
    assert.deepEqual(
      s.sessions.map((x) => x.id),
      ['b', 'a']
    );
  });
});

describe('series of an exercise', () => {
  const squat = (sets: (number | null)[], promotedTo?: string): NonNullable<Entries> => ({
    squat: {
      levelId: 'squat.full',
      name: 'Squat',
      kind: 'reps',
      sets,
      ...(promotedTo ? { promotedTo } : {}),
    },
  });

  it('adds up the sets of each workout, counting an empty set as 0', () => {
    const s = { sessions: [at('a', '2026-11-16', squat([5, null, 4]))] };
    assert.equal(seriesFor(s, 'squat')[0]?.total, 9);
  });

  it('skips workouts without the exercise or without sets', () => {
    const s = {
      sessions: [
        at('a', '2026-11-16'),
        at('b', '2026-11-18', squat([])),
        at('c', '2026-11-20', squat([5])),
      ],
    };
    assert.deepEqual(
      seriesFor(s, 'squat').map((x) => x.date),
      ['2026-11-20']
    );
  });

  it('marks the workout that moved up a level and names the new level', () => {
    const s = {
      sessions: [at('a', '2026-11-16', squat([8, 8, 8], 'Split squat'))],
    };
    const [point] = seriesFor(s, 'squat');
    assert.deepEqual([point?.promoted, point?.promotedTo], [true, 'Split squat']);
  });

  it('leaves a workout without a level up unmarked', () => {
    const [point] = seriesFor({ sessions: [at('a', '2026-11-16', squat([5]))] }, 'squat');
    assert.deepEqual([point?.promoted, point?.promotedTo], [false, '']);
  });
});

describe('recent records of an exercise', () => {
  const pushup = (sets: number[]): NonNullable<Entries> => ({
    pushup: { levelId: 'pushup.dia', name: 'Diamond push-up', kind: 'reps', sets },
  });

  it('lists the last three workouts with the exercise, newest first', () => {
    const s = {
      sessions: [
        at('a', '2026-11-16', pushup([5, 5, 5])),
        at('b', '2026-11-18', pushup([6, 6, 6])),
        at('c', '2026-11-19'),
        at('d', '2026-11-20', pushup([7, 7, 7])),
        at('e', '2026-11-23', pushup([8, 8, 8])),
      ],
    };
    assert.deepEqual(
      recentRecords(s, 'pushup').map((x) => [x.date, x.name, x.kind, x.sets]),
      [
        ['2026-11-23', 'Diamond push-up', 'reps', [8, 8, 8]],
        ['2026-11-20', 'Diamond push-up', 'reps', [7, 7, 7]],
        ['2026-11-18', 'Diamond push-up', 'reps', [6, 6, 6]],
      ]
    );
  });
});

describe('level ups in the history', () => {
  it('counts every exercise that moved up a level, across the workouts', () => {
    const up = { name: 'Squat', sets: [8, 8, 8], promotedTo: 'Split squat' };
    const s = {
      sessions: [
        at('a', '2026-11-16', { squat: up, pushup: { ...up, promotedTo: 'Full push-up' } }),
        at('b', '2026-11-18', { squat: { name: 'Squat', sets: [5] } }),
        at('c', '2026-11-20', { row: up }),
        { id: 'd', date: '2026-11-23' },
      ],
    };
    assert.equal(levelUps(s), 3);
  });
});

describe('a session that caused a level up', () => {
  const s = {
    sessions: [
      at('a', '2026-11-16', { squat: { name: 'Squat', sets: [8], promotedTo: 'Split squat' } }),
      at('b', '2026-11-18', { squat: { name: 'Squat', sets: [5] } }),
    ],
  };

  it('is found by its id', () => {
    assert.equal(causedLevelUp(s, 'a'), true);
  });

  it('is not a session without a level up', () => {
    assert.equal(causedLevelUp(s, 'b'), false);
  });

  it('is not a session that is not in the history', () => {
    assert.equal(causedLevelUp(s, 'z'), false);
  });
});

describe('length of a session in minutes', () => {
  it('rounds to the nearest minute', () => {
    assert.equal(sessionMinutes({ durationSec: 1769 }), 29);
  });

  it('shows at least one minute for a very short session', () => {
    assert.equal(sessionMinutes({ durationSec: 10 }), 1);
  });

  it('has no length when the duration was not saved', () => {
    assert.equal(sessionMinutes({}), null);
  });

  it('has no length when the duration is zero', () => {
    assert.equal(sessionMinutes({ durationSec: 0 }), null);
  });
});
