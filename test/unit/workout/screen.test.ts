import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { defaultState, swapWarmup } from '../../../src/history/index.ts';
import { warmupItems } from '../../../src/programs/index.ts';
import {
  advance,
  hasLoggedSets,
  screenVideo,
  start,
  swapChoices,
} from '../../../src/workout/index.ts';
import type { Workout } from '../../../src/workout/index.ts';

const T0 = new Date('2026-11-16T10:00:00').getTime(); // WHY: a Monday.

type Tap = 'begin' | 'hit' | 'miss' | 'finish' | 'restSkip';
const after = (taps: readonly Tap[], w = start(defaultState(), T0)): Workout =>
  taps.reduce<Workout>((now, type) => advance(now, { type }, T0).workout, w);

describe('the sets logged in a workout', () => {
  it('are none when the workout starts', () => {
    assert.equal(hasLoggedSets(start(defaultState(), T0)), false);
  });

  it('count once a set is done', () => {
    assert.equal(hasLoggedSets(after(['begin', 'hit'])), true);
  });

  it('count a missed set too', () => {
    assert.equal(hasLoggedSets(after(['begin', 'miss'])), true);
  });
});

// WHY: the default workout starts with Yuri's shoulder band warm-up, then 3 sets of the squat and
// the Romanian deadlift.
describe('the video a workout screen shows', () => {
  it('is the video of the warm-up item', () => {
    assert.equal(screenVideo(start(defaultState(), T0)), 'w.shoulder');
  });

  it('is the video of the level during a set', () => {
    assert.equal(screenVideo(after(['begin'])), 'squat.sq');
  });

  it('stays the video of the exercise during a rest before its next set', () => {
    assert.equal(screenVideo(after(['begin', 'hit'])), 'squat.sq');
  });

  it('is the video of the next exercise during the rest before it', () => {
    const lastSquatSet = after(['begin', 'hit', 'restSkip', 'hit', 'restSkip']);
    assert.equal(screenVideo(after(['hit'], lastSquatSet)), 'hinge.rdl');
  });

  it('is none on the summary', () => {
    assert.equal(screenVideo(after(['begin', 'finish'])), null);
  });
});

describe('the swaps of a warm-up item', () => {
  it('offer the alternatives of the guide item, with the guide item picked', () => {
    const [band] = warmupItems(defaultState());
    assert.ok(band);
    assert.deepEqual(swapChoices(band), {
      base: 'shoulder',
      picked: '',
      alts: [
        { id: 'shoulder_wall', label: 'Wall slides' },
        { id: 'shoulder_scap', label: 'Scapular push-ups' },
      ],
    });
  });

  it('mark the alternative in use as picked', () => {
    const [wall] = warmupItems(swapWarmup(defaultState(), 'shoulder', 'shoulder_wall'));
    assert.ok(wall);
    assert.equal(swapChoices(wall)?.picked, 'shoulder_wall');
  });

  it('are none for an item without alternatives', () => {
    const sky = warmupItems(defaultState())[1];
    assert.ok(sky);
    assert.equal(swapChoices(sky), null);
  });
});
