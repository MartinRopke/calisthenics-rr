import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { VIDEOS } from '../../../src/exercises/index.ts';
import { WARMUP, WARMUP_EXTRAS } from '../../../src/programs/index.js';

describe('warm-up content', () => {
  it('gives every warm-up item and alternative a video', () => {
    WARMUP.concat(WARMUP_EXTRAS.filter((x) => x.q)).forEach((w) =>
      assert.ok(VIDEOS['w.' + w.id], 'missing video: w.' + w.id)
    );
    WARMUP.forEach((w) =>
      (w.alts || []).forEach((x) => assert.ok(VIDEOS['w.' + x.id], 'missing video: w.' + x.id))
    );
  });
});
