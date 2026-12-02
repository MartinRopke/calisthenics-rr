import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { LADDERS, VIDEOS, SLOTS, isSlot, ytUrl } from '../../../src/exercises/index.ts';
import type { Ladder, Level, Slot, SlotInfo } from '../../../src/exercises/index.ts';

type Video = Readonly<{ id: string; t: string; c: string }>;
const ladders: Readonly<Record<Slot, Ladder>> = LADDERS;
const slots: Readonly<Record<Slot, SlotInfo>> = SLOTS;
const videos: Readonly<Record<string, Video | undefined>> = VIDEOS;
const slotKeys = Object.keys(ladders).filter(isSlot);
const allLevels = (): [Slot, Level][] =>
  slotKeys.flatMap((s) =>
    Object.values(ladders[s].paths).flatMap((p) => p.levels.map((l): [Slot, Level] => [s, l]))
  );

describe('content data', () => {
  it('gives every level cues and a valid range', () => {
    allLevels().forEach(([s, l]) => {
      assert.ok(l.cues.length > 0 || slots[s].general.length > 0, l.id);
      assert.ok(l.hi > l.lo, l.id);
    });
  });

  it('gives every level a valid video', () => {
    allLevels().forEach(([, l]) => {
      assert.ok(videos[l.id], 'missing video: ' + l.id);
    });
    allLevels().forEach(([, l]) => {
      l.setup.forEach((o) => {
        assert.ok(o.label && (!o.k || videos[o.k]), 'missing setup video: ' + String(o.k));
      });
    });
    Object.entries(videos).forEach(([k, v]) => {
      assert.ok(v && /^[A-Za-z0-9_-]{11}$/.test(v.id) && v.t && v.c, k);
    });
  });

  it('offers a way to do the ring ab rollouts without rings and says it is not from the guide', () => {
    const roll = allLevels().find(([, l]) => l.id === 'core_ae.roll')?.[1];
    assert.ok(roll);
    assert.deepEqual(
      roll.setup.map((o) => o.label),
      ['Towel on the floor']
    );
    assert.equal(roll.std, 'Rings');
    assert.ok(roll.cues.some((c) => c.includes('not from the guide')));
  });

  it('keeps the default path of every ladder among its paths', () => {
    slotKeys.forEach((s) => {
      assert.ok(ladders[s].paths[ladders[s].defaultPath], s);
    });
  });

  it('fills the plain defaults of a level that only names its video search', () => {
    const level = LADDERS.pushup.paths.main.levels.find((l) => l.id === 'pushup.full');
    assert.deepEqual(
      [level?.perSide, level?.cues, level?.equip, level?.setup, level?.std, level?.note],
      [false, [], '', [], 'Standard', '']
    );
  });
});

describe('video search link', () => {
  it('searches YouTube for the encoded query', () => {
    assert.equal(
      ytUrl('push up & form'),
      'https://www.youtube.com/results?search_query=push%20up%20%26%20form'
    );
  });
});
