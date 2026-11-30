import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import {
  defaultState,
  projectWorkouts,
  shownWarmupItem,
  todayProjection,
} from '../../../src/history/index.ts';
import type { Slot } from '../../../src/exercises/index.ts';
import { warmupItems } from '../../../src/programs/index.ts';
import { finish, mkW } from '../finished-workouts.ts';

type Projected = ReturnType<typeof projectWorkouts>[number];
type Item = Projected['items'][number];

// WHY: the workout at `i` and its item for `slot`, failing the test when either is missing.
const itemAt = (out: readonly Projected[], i: number, slot: Slot): Item => {
  const found = out[i]?.items.find((x) => x.slot === slot);
  assert.ok(found, slot + ' missing in workout ' + String(i));
  return found;
};

describe('projected workouts', () => {
  it('projects the next Monday, Wednesday and Friday with rising targets', () => {
    const s = defaultState();
    const p = projectWorkouts(s, '2026-11-16', 3); // WHY: a Monday with no workout done, so today is simulated and left out of the list.
    assert.deepEqual(
      p.map((x) => x.date),
      ['2026-11-18', '2026-11-20', '2026-11-23']
    );
    assert.deepEqual(itemAt(p, 0, 'row').targets, [6, 6, 6]);
    assert.deepEqual(itemAt(p, 1, 'row').targets, [7, 7, 7]);
    assert.equal(s.sessions.length, 0); // WHY: the real state stays untouched.
    const q = projectWorkouts(s, '2026-11-17', 1); // WHY: a Tuesday, so the list starts on Wednesday and today is not simulated.
    assert.equal(q[0]?.date, '2026-11-18');
    assert.deepEqual(itemAt(q, 0, 'row').targets, [5, 5, 5]);
  });

  it('flags a level up in the projection and restarts at 3x5', () => {
    const s = defaultState();
    finish(s, mkW(s, { pushup: [7, 7, 7] }), '2026-11-14', 0);
    const p = projectWorkouts(s, '2026-11-16', 2);
    assert.equal(itemAt(p, 0, 'pushup').promotedTo, undefined);
    const pp = projectWorkouts(s, '2026-11-17', 3);
    assert.ok(pp.some((x) => x.items.find((i) => i.slot === 'pushup')?.promotedTo));
  });
});

describe('projected workouts: which days and exercises', () => {
  it('does not simulate today once a workout is done today', () => {
    const s = { ...defaultState(), sessions: [{ id: 'a', date: '2026-11-18', entries: {} }] };
    const out = projectWorkouts(s, '2026-11-18', 1);
    assert.deepEqual(itemAt(out, 0, 'row').targets, [5, 5, 5]);
  });

  it('lists only the exercises in the workout', () => {
    const out = projectWorkouts(defaultState(), '2026-11-17', 1);
    assert.equal(
      out[0]?.items.some((x) => x.slot === 'pullup'),
      false
    );
  });

  it('flags the level up only on the exercise that moved up', () => {
    const s = defaultState();
    finish(s, mkW(s, { pushup: [5, 5, 5] }), '2026-11-09', 0);
    finish(s, mkW(s, { pushup: [6, 6, 6] }), '2026-11-11', 0);
    finish(s, mkW(s, { pushup: [7, 7, 7] }), '2026-11-13', 0); // WHY: targets are now 8, 8, 8.
    const out = projectWorkouts(s, '2026-11-17', 1);
    assert.equal(itemAt(out, 0, 'row').promotedTo, undefined);
  });
});

describe('projected workouts: what changed', () => {
  const TODAY = '2026-11-18'; // WHY: a Wednesday, so today's workout is planned and the next one is Friday.

  it('flags raised targets against the workout before, and keeps the old ones', () => {
    const s = defaultState();
    const out = projectWorkouts(s, TODAY, 2);
    const row = itemAt(out, 0, 'pushup');
    assert.equal(row.change, 'targets');
    assert.deepEqual(row.prev?.targets, [5, 5, 5]);
    assert.deepEqual(row.targets, [6, 6, 6]);
  });

  it('says by how much the first target went up', () => {
    const out = projectWorkouts(defaultState(), TODAY, 2);
    assert.equal(itemAt(out, 0, 'pushup').added, 1);
  });

  it('says by how many seconds the first target of a hold went up', () => {
    const out = projectWorkouts(defaultState(), TODAY, 2);
    assert.equal(itemAt(out, 0, 'core_ae').added, 5);
  });

  it('flags a new level and names the one it replaces', () => {
    const s = defaultState();
    finish(s, mkW(s, { pushup: [5, 5, 5] }), '2026-11-09', 0);
    finish(s, mkW(s, { pushup: [6, 6, 6] }), '2026-11-11', 0);
    finish(s, mkW(s, { pushup: [7, 7, 7] }), '2026-11-13', 0); // WHY: targets are now 8, 8, 8.
    const out = projectWorkouts(s, TODAY, 2); // WHY: today hits 8 and moves up
    const row = itemAt(out, 0, 'pushup');
    assert.equal(row.change, 'level');
    assert.equal(row.prev?.name, 'Diamond push-up');
    assert.deepEqual(row.targets, [5, 5, 5]);
  });

  it('compares each projected workout with the one right before it', () => {
    const s = defaultState();
    const out = projectWorkouts(s, TODAY, 3);
    assert.deepEqual(itemAt(out, 1, 'pushup').prev?.targets, [6, 6, 6]);
    assert.deepEqual(itemAt(out, 1, 'pushup').targets, [7, 7, 7]);
  });

  it('reports no change when nothing differs from the workout before', () => {
    const s = defaultState();
    s.levels.pushup.idx = 4; // WHY: the last step of its ladder never promotes, so at 8 reps nothing moves.
    finish(s, mkW(s, { pushup: [5, 5, 5] }), '2026-11-09', 0);
    finish(s, mkW(s, { pushup: [6, 6, 6] }), '2026-11-11', 0);
    finish(s, mkW(s, { pushup: [7, 7, 7] }), '2026-11-13', 0);
    finish(s, mkW(s, { pushup: [8, 8, 8] }), '2026-11-14', 0);
    const out = projectWorkouts(s, TODAY, 2);
    assert.equal(itemAt(out, 0, 'pushup').change, null);
  });
});

describe('the projection Today shows', () => {
  it('starts with the next workout day when today is already done', () => {
    const s = defaultState();
    finish(s, mkW(s, { row: [5, 5, 5] }), '2026-11-27', 1800); // WHY: a Friday.
    const { doneToday, upcoming } = todayProjection(s, '2026-11-27', 0);
    assert.equal(doneToday?.date, '2026-11-27');
    assert.deepEqual(
      upcoming.map((x) => x.date),
      ['2026-11-30', '2026-12-02', '2026-12-04']
    );
  });

  it('lists the next three workouts when today is not done', () => {
    const { doneToday, upcoming } = todayProjection(defaultState(), '2026-11-27', 0);
    assert.equal(doneToday, undefined);
    assert.deepEqual(
      upcoming.map((x) => x.date),
      ['2026-11-30', '2026-12-02', '2026-12-04']
    );
  });

  it('previews nothing on today', () => {
    const { shownDay, preview } = todayProjection(defaultState(), '2026-11-27', 0);
    assert.deepEqual([shownDay, preview], [0, undefined]);
  });

  it('previews the picked upcoming workout', () => {
    const { shownDay, preview } = todayProjection(defaultState(), '2026-11-27', 2);
    assert.deepEqual([shownDay, preview?.date], [2, '2026-12-02']);
  });

  it('shows today when the picked day is past the upcoming workouts', () => {
    const { shownDay, preview } = todayProjection(defaultState(), '2026-11-27', 4);
    assert.deepEqual([shownDay, preview], [0, undefined]);
  });

  it('shows the warm-up of today when no day is picked', () => {
    const state = defaultState();
    const { warmup } = todayProjection(state, '2026-11-27', 0);
    assert.deepEqual(warmup, warmupItems(state));
  });

  it('shows the warm-up of the picked day', () => {
    const { warmup, preview } = todayProjection(defaultState(), '2026-11-27', 2);
    assert.equal(warmup, preview?.warm);
  });
});

describe('a warm-up item opened from Today', () => {
  it('is the item of the warm-up of the picked day', () => {
    const { warmup } = todayProjection(defaultState(), '2026-11-27', 2);
    const first = warmup[0];
    assert.equal(shownWarmupItem(defaultState(), '2026-11-27', 2, first?.id ?? ''), first);
  });

  it('is nothing when the day shown has no such item', () => {
    assert.equal(shownWarmupItem(defaultState(), '2026-11-27', 0, 'nothing'), undefined);
  });
});
