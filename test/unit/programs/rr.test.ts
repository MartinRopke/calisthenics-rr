import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { VIDEOS } from '../../../src/exercises/index.ts';
import { WARMUP, WARMUP_EXTRAS } from '../../../src/programs/index.ts';
import type { WarmupStep } from '../../../src/programs/index.ts';

const videos: Readonly<Record<string, unknown>> = VIDEOS;
const warmup: readonly WarmupStep[] = WARMUP;
const extras: readonly WarmupStep[] = WARMUP_EXTRAS;

describe('warm-up content', () => {
  it('gives every warm-up item and alternative a video', () => {
    warmup.concat(extras.filter((x) => x.q)).forEach((w) => {
      assert.ok(videos['w.' + w.id], 'missing video: w.' + w.id);
    });
    warmup.forEach((w) => {
      (w.alts ?? []).forEach((x) => {
        assert.ok(videos['w.' + x.id], 'missing video: w.' + x.id);
      });
    });
  });
});
