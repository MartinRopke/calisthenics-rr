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

describe('video embed', () => {
  it('embeds through the no-cookie domain with the video id', () => {
    const url = V.videoEmbedUrl('abc123');
    assert.ok(url.startsWith('https://www.youtube-nocookie.com/embed/abc123?'));
  });

  it('turns captions off by default', () => {
    const params = new URL(V.videoEmbedUrl('abc123')).searchParams;
    assert.equal(params.get('cc_load_policy'), '0');
  });

  it('keeps the player inline and free of related videos', () => {
    const params = new URL(V.videoEmbedUrl('abc123')).searchParams;
    assert.equal(params.get('playsinline'), '1');
    assert.equal(params.get('rel'), '0');
  });

  it('lets the page talk to the player so captions can be switched off', () => {
    const params = new URL(V.videoEmbedUrl('abc123')).searchParams;
    assert.equal(params.get('enablejsapi'), '1');
  });

  it('builds the player command that unloads the captions module', () => {
    assert.deepEqual(JSON.parse(V.videoCommand('unloadModule', ['captions'])), {
      event: 'command',
      func: 'unloadModule',
      args: ['captions'],
      id: 1,
      channel: 'widget',
    });
  });

  it('has a plain YouTube link to fall back on', () => {
    assert.equal(V.videoWatchUrl('abc123'), 'https://www.youtube.com/watch?v=abc123');
  });
});
