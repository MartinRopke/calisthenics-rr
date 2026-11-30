import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import {
  CAPTION_RETRIES_MS,
  PLAYER_LISTENING,
  isPlayerReady,
  videoCommand,
  videoEmbedUrl,
  videoWatchUrl,
} from '../../../src/exercises/index.ts';

describe('video embed', () => {
  it('embeds through the no-cookie domain with the video id', () => {
    const url = videoEmbedUrl('abc123');
    assert.ok(url.startsWith('https://www.youtube-nocookie.com/embed/abc123?'));
  });

  it('turns captions off by default', () => {
    const params = new URL(videoEmbedUrl('abc123')).searchParams;
    assert.equal(params.get('cc_load_policy'), '0');
  });

  it('keeps the player inline and free of related videos', () => {
    const params = new URL(videoEmbedUrl('abc123')).searchParams;
    assert.equal(params.get('playsinline'), '1');
    assert.equal(params.get('rel'), '0');
  });

  it('lets the page talk to the player so captions can be switched off', () => {
    const params = new URL(videoEmbedUrl('abc123')).searchParams;
    assert.equal(params.get('enablejsapi'), '1');
  });

  it('builds the player command that unloads the captions module', () => {
    assert.deepEqual(JSON.parse(videoCommand('unloadModule', ['captions'])), {
      event: 'command',
      func: 'unloadModule',
      args: ['captions'],
      id: 1,
      channel: 'widget',
    });
  });

  it('has a plain YouTube link to fall back on', () => {
    assert.equal(videoWatchUrl('abc123'), 'https://www.youtube.com/watch?v=abc123');
  });
});

describe('a message from the player', () => {
  it('says the player is ready when it reports onReady', () => {
    assert.equal(isPlayerReady(JSON.stringify({ event: 'onReady', id: 1 })), true);
  });

  it('is not ready on any other event, such as a position update', () => {
    assert.equal(isPlayerReady(JSON.stringify({ event: 'infoDelivery', info: {} })), false);
  });

  it('is not ready when the message is not JSON', () => {
    assert.equal(isPlayerReady('{not json'), false);
  });

  it('is not ready when the message is not text', () => {
    assert.equal(isPlayerReady({ event: 'onReady' }), false);
  });

  it('is not ready when the JSON holds no object', () => {
    assert.equal(isPlayerReady('null'), false);
  });
});

describe('keeping the captions off', () => {
  it('tells the player the page listens, so it answers with onReady', () => {
    assert.deepEqual(JSON.parse(PLAYER_LISTENING), {
      event: 'listening',
      id: 1,
      channel: 'widget',
    });
  });

  it('tries often in the first 3 seconds, then every 2 seconds up to 20', () => {
    assert.deepEqual(
      CAPTION_RETRIES_MS,
      [0, 600, 1200, 1800, 2400, 3000, 5000, 7000, 9000, 11000, 13000, 15000, 17000, 19000]
    );
  });
});
