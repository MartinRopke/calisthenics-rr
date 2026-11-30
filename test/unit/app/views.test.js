import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import * as V from '../../../src/app/views.js';

describe('small helpers', () => {
  it('esc escapes HTML special characters', () => {
    assert.equal(V.esc('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  });

  it('countText uses the singular only for a count of 1', () => {
    assert.equal(V.countText(1, 'exercise'), '1 exercise');
    assert.equal(V.countText(0, 'exercise'), '0 exercises');
    assert.equal(V.countText(9, 'workout'), '9 workouts');
    assert.equal(V.countText(1, 'level up'), '1 level up');
    assert.equal(V.countText(2, 'rep'), '2 reps');
  });

  it('amountText counts seconds on holds and reps on the rest', () => {
    assert.equal(V.amountText('hold', 1), '1 s');
    assert.equal(V.amountText('reps', 1), '1 rep');
    assert.equal(V.amountText('reps', 5), '5 reps');
  });
});
