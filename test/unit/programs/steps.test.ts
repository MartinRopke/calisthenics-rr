import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import {
  activeSlotCount,
  buildSteps,
  isActive,
  restSeconds,
  warmupItems,
  warmupVideoKey,
} from '../../../src/programs/index.ts';
import { ladderOf } from '../../../src/exercises/index.ts';
import { defaultState } from '../../../src/history/index.ts';

describe('workout structure', () => {
  it('skips the pull-up without a bar and alternates the three sets', () => {
    const s = defaultState();
    s.settings.hasDip = true;
    const st = buildSteps(s);
    assert.ok(!st.some((x) => x.slot === 'pullup'));
    assert.equal(st.length, 3 * 2 + 3 * 2 + 3 * 2 + 3 * 3 - 3); // WHY: pairs give 1 + 2 + 2 = 5 exercises, plus core 3.
  });

  it('orders a pair as A,B,A,B,A,B when the bar is available', () => {
    const s = defaultState();
    s.settings.hasBar = true;
    s.settings.hasDip = true;
    const st = buildSteps(s);
    assert.deepEqual(
      st.slice(0, 6).map((x) => x.slot + String(x.set)),
      ['pullup1', 'squat1', 'pullup2', 'squat2', 'pullup3', 'squat3']
    );
    assert.equal(st.length, 6 * 3 + 9);
    assert.equal(st.at(-1)?.slot, 'core_ex');
  });

  it('names the group of each step after its pair or the core', () => {
    const s = defaultState();
    s.settings.hasBar = true;
    s.settings.hasDip = true;
    const groups = [...new Set(buildSteps(s).map((x) => x.group))];
    assert.deepEqual(groups, ['p1', 'p2', 'p3', 'core']);
  });

  it('rests 90 s after strength and 60 s after core', () => {
    const s = defaultState();
    assert.equal(restSeconds(s, 'row'), 90);
    assert.equal(restSeconds(s, 'core_ae'), 60);
  });

  it('includes the dip only when hasDip is on', () => {
    const s = defaultState();
    assert.equal(isActive(s, 'dip'), false);
    s.settings.hasDip = true;
    assert.equal(isActive(s, 'dip'), true);
  });
});

describe('warm-up', () => {
  it('preps the wrists before any item that puts weight on the hands', () => {
    const ids = warmupItems(defaultState()).map((w) => w.id);
    assert.deepEqual(ids, ['wrist', 'shoulder', 'sky', 'deadbug']);
  });

  it('swaps the shoulder drill for wall slides and back to the guide', () => {
    const s = defaultState();
    assert.equal(warmupItems(s)[1]?.id, 'shoulder');
    s.settings.warmAlt = { shoulder: 'shoulder_wall' };
    const items = warmupItems(s);
    assert.equal(items[1]?.name, 'Wall slides');
    assert.equal(items[1].base, 'shoulder');
    assert.equal(items[1].fromGuide, false);
    assert.equal(items.length, 4);
    s.settings.warmAlt = {};
    assert.equal(warmupItems(s)[1]?.id, 'shoulder');
  });

  it('adds extras as levels advance', () => {
    const s = defaultState();
    assert.equal(warmupItems(s).length, 4);
    s.settings.hasBar = true;
    s.settings.hasDip = true;
    s.levels.pullup.idx = 2;
    s.levels.dip.idx = 1;
    assert.equal(warmupItems(s).length, 6);
  });

  it('shows extras with the level and picks the previous level correctly', () => {
    const s = defaultState();
    s.settings.hasBar = true;
    s.settings.hasDip = true;
    s.levels.squat.idx = 3;
    s.levels.hinge.idx = 3;
    s.levels.pullup.idx = 2;
    s.levels.dip.idx = 1;
    const items = warmupItems(s),
      names = items.map((x) => x.name);
    assert.equal(items.length, 8);
    assert.ok(names.includes('Split squat') && names.includes('Banded nordic curl negative'));
    assert.ok(items.every((x) => x.how.length && x.n && x.unit));
  });

  it('keeps the name of an extra that is not a previous level', () => {
    const s = defaultState();
    s.settings.hasBar = true;
    s.settings.hasDip = true;
    s.levels.pullup.idx = 2;
    s.levels.dip.idx = 1;
    const names = warmupItems(s).map((x) => x.name);
    assert.deepEqual(names.slice(4), ['Arch hangs', 'Support hold']);
  });

  it('describes a previous level extra as the level before today', () => {
    const s = defaultState();
    s.levels.squat.idx = 3;
    const extra = warmupItems(s).at(-1);
    assert.deepEqual(extra?.how, [
      "This is the level before today's",
      'Do it with clean technique, without rushing',
    ]);
  });

  it('shows the video of the level before today on a previous level extra', () => {
    const s = defaultState();
    s.levels.squat.idx = 3;
    const extra = warmupItems(s).at(-1);
    assert.ok(extra);
    assert.equal(warmupVideoKey(extra), ladderOf(s, 'squat')[2]?.id);
  });

  it('shows the warm-up video of a fixed warm-up item', () => {
    const first = warmupItems(defaultState())[0];
    assert.ok(first);
    assert.equal(warmupVideoKey(first), 'w.wrist');
  });
});

describe('the exercises of a workout', () => {
  it('counts the pull-up only with the bar', () => {
    const s = defaultState();
    const without = activeSlotCount(s);
    s.settings.hasBar = true;
    assert.equal(activeSlotCount(s), without + 1);
  });
});
