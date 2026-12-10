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

// WHY: a sentinel that the browser can drop, as Safari does, firing its release event.
const droppableApi = () => {
  const calls = [];
  const sentinels = [];
  return {
    calls,
    drop: () => {
      const s = sentinels.at(-1);
      s.onRelease?.();
    },
    api: {
      request: (type) => {
        calls.push(type);
        const sentinel = {
          release: () => Promise.resolve(),
          addEventListener: (name, fn) => {
            if (name === 'release') sentinel.onRelease = fn;
          },
        };
        sentinels.push(sentinel);
        return Promise.resolve(sentinel);
      },
    },
  };
};

describe('the screen wake lock', () => {
  it('asks only once while it holds the lock', async () => {
    const { api, calls } = droppableApi();
    const lock = createWakeLock(api);
    lock.acquire();
    lock.acquire();
    await Promise.resolve();
    lock.acquire();
    assert.deepEqual(calls, ['screen']);
  });

  it('asks again once the browser dropped the lock', async () => {
    const { api, calls, drop } = droppableApi();
    const lock = createWakeLock(api);
    lock.acquire();
    await Promise.resolve();
    drop();
    lock.acquire();
    assert.deepEqual(calls, ['screen', 'screen']);
  });

  it('lets go of a lock that arrives after the workout ended', async () => {
    const { api, calls } = fakeApi();
    const lock = createWakeLock(api);
    lock.acquire();
    lock.release();
    await Promise.resolve();
    assert.deepEqual(calls, ['screen', 'release']);
  });

  it('asks again after a refused request', async () => {
    const calls = [];
    const lock = createWakeLock({
      request: () => {
        calls.push('screen');
        return Promise.reject(new Error('needs a tap'));
      },
    });
    lock.acquire();
    await Promise.resolve();
    await Promise.resolve();
    lock.acquire();
    assert.deepEqual(calls, ['screen', 'screen']);
  });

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
