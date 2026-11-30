import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { defaultState, pickLevel } from '../../../src/history/index.ts';
import { advance, changeLevelEvent, levelLocked, start } from '../../../src/workout/index.ts';

const T0 = new Date('2026-11-16T10:00:00').getTime(); // WHY: a Monday.

// WHY: the default workout starts with the squat once the warm-up is skipped.
const begun = () => advance(start(defaultState(), T0), { type: 'begin' }, T0).workout;

describe('the level of an exercise during a workout', () => {
  it('can change before any set of the exercise was done', () => {
    assert.equal(levelLocked(begun(), 'squat'), false);
  });

  it('is locked once a set of the exercise was done', () => {
    const w = advance(begun(), { type: 'hit' }, T0).workout;
    assert.equal(levelLocked(w, 'squat'), true);
  });

  it('can change for an exercise the workout does not have', () => {
    assert.equal(levelLocked(begun(), 'pullup'), false);
  });

  it('reaches the workout as an event for the exercise and the level picked', () => {
    const event = changeLevelEvent(pickLevel(defaultState(), 'pushup', 2), 'pushup', 2);
    assert.deepEqual(
      [event.slot, event.idx, event.prescription.level.name],
      ['pushup', 2, 'Full push-up']
    );
  });

  it('starts the new level at its first targets', () => {
    const event = changeLevelEvent(pickLevel(defaultState(), 'pushup', 2), 'pushup', 2);
    assert.deepEqual(event.prescription.targets, [5, 5, 5]);
  });
});
