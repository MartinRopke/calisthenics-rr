import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { LADDERS, VIDEOS, SLOTS } from '../../../src/exercises/index.js';
import { WARMUP, WARMUP_EXTRAS } from '../../../src/programs/index.js';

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

  it('gives every level and warm-up item a valid video', () => {
    const V = VIDEOS;
    Object.keys(LADDERS).forEach((s) =>
      Object.values(LADDERS[s].paths).forEach((p) =>
        p.levels.forEach((l) => {
          assert.ok(V[l.id], 'missing video: ' + l.id);
        })
      )
    );
    WARMUP.concat(WARMUP_EXTRAS.filter((x) => x.q)).forEach((w) =>
      assert.ok(V['w.' + w.id], 'missing video: w.' + w.id)
    );
    WARMUP.forEach((w) =>
      (w.alts || []).forEach((x) => assert.ok(V['w.' + x.id], 'missing video: w.' + x.id))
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
