import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { scheduleHint, weekCalendar } from '../../../src/programs/index.js';

describe('schedule', () => {
  it('gives the right hint for the day', () => {
    assert.equal(scheduleHint([], '2026-11-16').kind, 'go'); // WHY: a Monday.
    assert.equal(scheduleHint([], '2026-11-17').kind, 'off'); // WHY: a Tuesday.
    assert.equal(scheduleHint([{ date: '2026-11-16' }], '2026-11-17').kind, 'rest');
    assert.equal(scheduleHint([{ date: '2026-11-16' }], '2026-11-16').kind, 'done');
  });
});

describe('week calendar', () => {
  // WHY: 2026-11-18 is a Wednesday, so the week runs from Monday 2026-11-16 to Sunday 2026-11-22.
  const TODAY = '2026-11-18';
  const sess = (...dates) => dates.map((date, i) => ({ id: 's' + i, date, entries: {} }));

  it('lists weeks oldest first with the current week last, each with 7 days from Monday', () => {
    const weeks = weekCalendar([], 3, TODAY, 3);
    assert.equal(weeks.length, 3);
    assert.equal(weeks[2].start, '2026-11-16');
    assert.equal(weeks[0].start, '2026-11-02');
    assert.deepEqual(
      weeks[2].days.map((d) => d.date),
      [
        '2026-11-16',
        '2026-11-17',
        '2026-11-18',
        '2026-11-19',
        '2026-11-20',
        '2026-11-21',
        '2026-11-22',
      ]
    );
  });

  it('marks the days that had a workout', () => {
    const weeks = weekCalendar(sess('2026-11-16', '2026-11-18'), 1, TODAY, 3);
    assert.deepEqual(
      weeks[0].days.map((d) => d.trained),
      [true, false, true, false, false, false, false]
    );
    assert.equal(weeks[0].n, 2);
  });

  it('marks today and the days that have not happened yet', () => {
    const [w] = weekCalendar([], 1, TODAY, 3);
    assert.deepEqual(
      w.days.map((d) => d.state),
      ['past', 'past', 'today', 'future', 'future', 'future', 'future']
    );
  });

  it('counts a day once even with two workouts on it', () => {
    const [w] = weekCalendar(sess('2026-11-16', '2026-11-16'), 1, TODAY, 3);
    assert.equal(w.n, 1);
  });

  it('meets the goal at 3 workout days in the week', () => {
    const two = weekCalendar(sess('2026-11-16', '2026-11-18'), 1, TODAY, 3)[0];
    const three = weekCalendar(sess('2026-11-16', '2026-11-18', '2026-11-20'), 1, TODAY, 3)[0];
    assert.equal(two.goalMet, false);
    assert.equal(three.goalMet, true);
  });
});
