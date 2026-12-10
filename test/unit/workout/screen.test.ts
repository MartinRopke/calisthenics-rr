import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { defaultState, swapWarmup } from '../../../src/history/index.ts';
import { warmupItems } from '../../../src/programs/index.ts';
import {
  advance,
  currentWarmupItem,
  warmupIndex,
  hasLoggedSets,
  isOver,
  isTicking,
  setOutcomes,
  screenVideo,
  summaryMinutes,
  start,
  swapChoices,
  targetOf,
} from '../../../src/workout/index.ts';
import type { Workout } from '../../../src/workout/index.ts';

const T0 = new Date('2026-11-16T10:00:00').getTime(); // WHY: a Monday.

type Tap = 'begin' | 'hit' | 'miss' | 'finish' | 'restSkip' | 'pause';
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

// WHY: the default workout starts with the wrist prep, then 3 sets of the squat and
// the Romanian deadlift.
describe('the video a workout screen shows', () => {
  it('is the video of the warm-up item', () => {
    assert.equal(screenVideo(start(defaultState(), T0)), 'w.wrist');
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
    const band = warmupItems(defaultState())[1];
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
    const wall = warmupItems(swapWarmup(defaultState(), 'shoulder', 'shoulder_wall'))[1];
    assert.ok(wall);
    assert.equal(swapChoices(wall)?.picked, 'shoulder_wall');
  });

  it('are none for an item without alternatives', () => {
    const sky = warmupItems(defaultState())[2];
    assert.ok(sky);
    assert.equal(swapChoices(sky), null);
  });
});

describe('a workout that is over', () => {
  it('is not over while sets remain', () => {
    assert.equal(isOver(after(['begin'])), false);
  });

  it('is over once it shows its summary', () => {
    assert.equal(isOver(after(['begin', 'finish'])), true);
  });
});

describe('the timer of a workout', () => {
  it('runs while the workout goes on', () => {
    assert.equal(isTicking(after(['begin'])), true);
  });

  it('stops while the workout is paused', () => {
    assert.equal(isTicking(after(['begin', 'pause'])), false);
  });

  it('stops once the workout is over', () => {
    assert.equal(isTicking(after(['begin', 'finish'])), false);
  });
});

describe('the length of a workout in the summary', () => {
  it('rounds to whole minutes', () => {
    assert.equal(summaryMinutes(150), 3);
  });

  it('is at least one minute', () => {
    assert.equal(summaryMinutes(0), 1);
  });
});

describe('the warm-up item on screen', () => {
  it('is the first one when the workout starts', () => {
    const w = start(defaultState(), T0);
    assert.equal(currentWarmupItem(w), w.warmup[0]);
  });

  it('stays the last one past the end of the warm-up', () => {
    const w = start(defaultState(), T0);
    assert.equal(currentWarmupItem({ ...w, warmI: w.warmup.length + 2 }), w.warmup.at(-1));
  });

  it('is counted from the first item, at 0', () => {
    assert.equal(warmupIndex(start(defaultState(), T0)), 0);
  });
});

describe('the target of a set', () => {
  it('is the target the workout prescribed for that set', () => {
    const logged = { ...start(defaultState(), T0).logged.pushup, targets: [5, 6, 7] };
    assert.equal(targetOf(logged, 2), 6);
  });

  it('is zero for a set the workout has no target for', () => {
    const logged = { ...start(defaultState(), T0).logged.pushup, targets: [5, 6, 7] };
    assert.equal(targetOf(logged, 4), 0);
  });
});

describe('the outcome of each set on the summary', () => {
  it('is hit when the set reached its target, missed below it and skipped when not done', () => {
    assert.deepEqual(setOutcomes({ sets: [7, 6, null], targets: [7, 7, 7] }), [
      'hit',
      'missed',
      'skipped',
    ]);
  });

  it('is hit above the target too', () => {
    assert.deepEqual(setOutcomes({ sets: [30], targets: [25] }), ['hit']);
  });
});
