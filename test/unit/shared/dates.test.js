import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import {
  isoDate,
  utcIso,
  parseISO,
  dayDiff,
  weekStartISO,
  weekStarts,
} from '../../../src/shared/index.js';

describe('dates', () => {
  it('writes a local date as year, month and day with leading zeros', () => {
    assert.equal(isoDate(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
  });

  it('reads and writes a date in UTC', () => {
    assert.equal(utcIso(parseISO('2026-03-09')), '2026-03-09');
  });

  it('counts the days between two dates', () => {
    assert.equal(dayDiff('2026-03-02', '2026-02-27'), 3);
  });

  it('finds the Monday that starts the week', () => {
    assert.equal(weekStartISO('2026-11-22'), '2026-11-16');
  });

  it('keeps a Monday as its own week start', () => {
    assert.equal(weekStartISO('2026-11-16'), '2026-11-16');
  });

  it('lists the week starts oldest first, ending with the current week', () => {
    assert.deepEqual(weekStarts(3, '2026-11-18'), ['2026-11-02', '2026-11-09', '2026-11-16']);
  });
});
