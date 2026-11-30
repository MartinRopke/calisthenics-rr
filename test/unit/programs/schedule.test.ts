import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { isTrainingDay, scheduleHint, weekCalendar } from '../../../src/programs/index.ts';

describe('training days', () => {
  it('trains on Monday, Wednesday and Friday only', () => {
    const days = ['16', '17', '18', '19', '20', '21', '22'].map((d) => '2026-11-' + d);
    assert.deepEqual(days.map(isTrainingDay), [true, false, true, false, true, false, false]);
  });
});

describe('schedule', () => {
  it('gives the right hint for the day', () => {
    assert.equal(scheduleHint([], '2026-11-16').kind, 'go'); // WHY: a Monday.
    assert.equal(scheduleHint([], '2026-11-17').kind, 'off'); // WHY: a Tuesday.
    assert.equal(scheduleHint([{ date: '2026-11-16' }], '2026-11-17').kind, 'rest');
    assert.equal(scheduleHint([{ date: '2026-11-16' }], '2026-11-16').kind, 'done');
  });
});

describe('schedule hint', () => {
  it('counts from the latest workout whatever the order of the list', () => {
    const sessions = [{ date: '2026-11-16' }, { date: '2026-11-12' }];
    assert.deepEqual(
      [sessions, sessions.toReversed()].map((list) => scheduleHint(list, '2026-11-17').kind),
      ['rest', 'rest']
    );
  });

  it('makes Monday, Wednesday and Friday full routine days', () => {
    assert.deepEqual(
      ['2026-11-16', '2026-11-18', '2026-11-20'].map((d) => scheduleHint([], d).kind),
      ['go', 'go', 'go']
    );
  });

  it('makes the weekend a day off', () => {
    assert.deepEqual(
      ['2026-11-21', '2026-11-22'].map((d) => scheduleHint([], d).kind),
      ['off', 'off']
    );
  });

  it('explains each hint in words', () => {
    assert.deepEqual(
      [
        scheduleHint([{ date: '2026-11-16' }], '2026-11-16'),
        scheduleHint([{ date: '2026-11-16' }], '2026-11-17'),
        scheduleHint([], '2026-11-18'),
        scheduleHint([], '2026-11-19'),
      ].map((h) => h.text),
      [
        'You already trained today.',
        'You trained yesterday. The guide asks for at least one day between workouts.',
        'Today is a full routine day.',
        'Today is a skill, mobility or rest day. You can still train if you want.',
      ]
    );
  });
});

describe('week calendar', () => {
  // WHY: 2026-11-18 is a Wednesday, so the week runs from Monday 2026-11-16 to Sunday 2026-11-22.
  const TODAY = '2026-11-18';
  const sess = (...dates: string[]) =>
    dates.map((date, i) => ({ id: 's' + String(i), date, entries: {} }));

  it('lists weeks oldest first with the current week last, each with 7 days from Monday', () => {
    const weeks = weekCalendar([], 3, TODAY, 3);
    assert.equal(weeks.length, 3);
    assert.equal(weeks[2]?.start, '2026-11-16');
    assert.equal(weeks[0]?.start, '2026-11-02');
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
      weeks[0]?.days.map((d) => d.trained),
      [true, false, true, false, false, false, false]
    );
    assert.equal(weeks[0].n, 2);
  });

  it('marks today and the days that have not happened yet', () => {
    const [w] = weekCalendar([], 1, TODAY, 3);
    assert.deepEqual(
      w?.days.map((d) => d.state),
      ['past', 'past', 'today', 'future', 'future', 'future', 'future']
    );
  });

  it('counts a day once even with two workouts on it', () => {
    const [w] = weekCalendar(sess('2026-11-16', '2026-11-16'), 1, TODAY, 3);
    assert.equal(w?.n, 1);
  });

  it('meets the goal at 3 workout days in the week', () => {
    const two = weekCalendar(sess('2026-11-16', '2026-11-18'), 1, TODAY, 3)[0];
    const three = weekCalendar(sess('2026-11-16', '2026-11-18', '2026-11-20'), 1, TODAY, 3)[0];
    assert.equal(two?.goalMet, false);
    assert.equal(three?.goalMet, true);
  });

  it('marks only the week of today as the current one', () => {
    const weeks = weekCalendar([], 3, TODAY, 3);
    assert.deepEqual(
      weeks.map((w) => w.current),
      [false, false, true]
    );
  });
});
