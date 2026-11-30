import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { createWakeLock } from '../../../src/app/wake-lock.ts';

const fakeApi = () => {
  const calls = [];
  const sentinel = {
    release: () => {
      calls.push('release');
      return Promise.resolve();
    },
  };
  return {
    calls,
    api: {
      request: (type) => {
        calls.push(type);
        return Promise.resolve(sentinel);
      },
    },
  };
};

describe('the screen wake lock', () => {
  it('asks the browser to keep the screen on', () => {
    const { api, calls } = fakeApi();
    createWakeLock(api).acquire();
    assert.deepEqual(calls, ['screen']);
  });

  it('releases the lock it holds', async () => {
    const { api, calls } = fakeApi();
    const lock = createWakeLock(api);
    lock.acquire();
    await Promise.resolve();
    lock.release();
    assert.deepEqual(calls, ['screen', 'release']);
  });

  it('releases a lock only once', async () => {
    const { api, calls } = fakeApi();
    const lock = createWakeLock(api);
    lock.acquire();
    await Promise.resolve();
    lock.release();
    lock.release();
    assert.deepEqual(calls, ['screen', 'release']);
  });

  it('does nothing on a browser without wake lock', () => {
    const lock = createWakeLock(undefined);
    lock.acquire();
    assert.doesNotThrow(() => lock.release());
  });

  it('ignores a refused request', async () => {
    const lock = createWakeLock({ request: () => Promise.reject(new Error('denied')) });
    lock.acquire();
    await Promise.resolve();
    assert.doesNotThrow(() => lock.release());
  });

  it('ignores a request that throws', () => {
    const lock = createWakeLock({
      request: () => {
        throw new Error('not allowed');
      },
    });
    assert.doesNotThrow(() => lock.acquire());
  });

  it('ignores a release that fails', async () => {
    const lock = createWakeLock({
      request: () => Promise.resolve({ release: () => Promise.reject(new Error('gone')) }),
    });
    lock.acquire();
    await Promise.resolve();
    assert.doesNotThrow(() => lock.release());
  });

  it('ignores a release that throws', async () => {
    const lock = createWakeLock({
      request: () =>
        Promise.resolve({
          release: () => {
            throw new Error('gone');
          },
        }),
    });
    lock.acquire();
    await Promise.resolve();
    assert.doesNotThrow(() => lock.release());
  });
});
