import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { weekStreak, weeklyCounts } from '../../../src/history/index.ts';

describe('weekly count', () => {
  it('starts the weekly count on Monday', () => {
    const sess = [
      { date: '2026-11-09' },
      { date: '2026-11-11' },
      { date: '2026-11-13' },
      { date: '2026-11-16' },
    ];
    const w = weeklyCounts(sess, 3, '2026-11-18');
    assert.deepEqual(
      w.map((x) => x.n),
      [0, 3, 1]
    );
    assert.equal(w[2]?.start, '2026-11-16');
  });
});

describe('week streak', () => {
  const week = (goalMet: boolean, current = false) => ({ goalMet, current });

  it('counts consecutive weeks that met the goal, ending at the latest week', () => {
    assert.equal(weekStreak([week(false), week(true), week(true), week(true)]), 3);
  });

  it('does not break on the current week while it is still unfinished', () => {
    assert.equal(weekStreak([week(true), week(true), week(false, true)]), 2);
  });

  it('adds the current week once it meets the goal', () => {
    assert.equal(weekStreak([week(true), week(true), week(true, true)]), 3);
  });

  it('stops at the first missed week', () => {
    assert.equal(weekStreak([week(true), week(false), week(true)]), 1);
  });

  it('is zero with no weeks met', () => {
    assert.equal(weekStreak([week(false), week(false, true)]), 0);
  });
});
