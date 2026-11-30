import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { LADDERS, VIDEOS, SLOTS } from '../../../src/exercises/index.js';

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
});
