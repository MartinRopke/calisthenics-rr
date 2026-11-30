import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { LADDERS, VIDEOS, SLOTS, ytUrl } from '../../../src/exercises/index.ts';

describe('content data', () => {
  it('gives every level cues and a valid range', () => {
    Object.keys(LADDERS).forEach((s) =>
      Object.values(LADDERS[s].paths).forEach((p) =>
        p.levels.forEach((l) => {
          assert.ok(l.cues.length > 0 || SLOTS[s].general.length > 0, l.id);
          assert.ok(l.hi > l.lo, l.id);
        })
      )
    );
  });

  it('gives every level a valid video', () => {
    const V = VIDEOS;
    Object.keys(LADDERS).forEach((s) =>
      Object.values(LADDERS[s].paths).forEach((p) =>
        p.levels.forEach((l) => {
          assert.ok(V[l.id], 'missing video: ' + l.id);
        })
      )
    );
    Object.keys(LADDERS).forEach((s) =>
      Object.values(LADDERS[s].paths).forEach((p) =>
        p.levels.forEach((l) =>
          l.setup.forEach((o) =>
            assert.ok(o.label && (!o.k || V[o.k]), 'missing setup video: ' + o.k)
          )
        )
      )
    );
    Object.keys(V).forEach((k) =>
      assert.ok(/^[A-Za-z0-9_-]{11}$/.test(V[k].id) && V[k].t && V[k].c, k)
    );
  });

  it('keeps the default path of every ladder among its paths', () => {
    Object.keys(LADDERS).forEach((s) => assert.ok(LADDERS[s].paths[LADDERS[s].defaultPath], s));
  });

  it('fills the plain defaults of a level that only names its video search', () => {
    const level = LADDERS.pushup.paths.main.levels.find((l) => l.id === 'pushup.full');
    assert.deepEqual(
      [level.perSide, level.cues, level.equip, level.setup, level.std, level.note],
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
