import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, renderHook } from '@testing-library/react';
import {
  useBrowserEvents,
  usePageLock,
  useWakeLock,
  useWorkoutTick,
} from '../../../src/app/browser.ts';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const counter = () => {
  const calls: string[] = [];
  const record = (name: string) => () => {
    calls.push(name);
  };
  return { calls, record };
};

describe('the workout timer', () => {
  // WHY: the first test of a file also pays for loading React and jsdom, so it stays the simplest.
  it('ticks four times a second while the workout runs', () => {
    const { calls, record } = counter();
    renderHook(() => {
      useWorkoutTick(record('tick'), true);
    });
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(calls).toHaveLength(4);
  });

  it('stays still while the workout does not run', () => {
    const { calls, record } = counter();
    renderHook(() => {
      useWorkoutTick(record('tick'), false);
    });
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(calls).toHaveLength(0);
  });

  it('stops once the workout stops running', () => {
    const { calls, record } = counter();
    const { rerender } = renderHook(
      ({ on }) => {
        useWorkoutTick(record('tick'), on);
      },
      { initialProps: { on: true } }
    );
    rerender({ on: false });
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(calls).toHaveLength(0);
  });
});

describe('the screen wake lock', () => {
  const fakeLock = () => {
    const { calls, record } = counter();
    return { calls, lock: { acquire: record('acquire'), release: record('release') } };
  };

  it('keeps the screen on while the workout runs', () => {
    const { calls, lock } = fakeLock();
    renderHook(() => {
      useWakeLock(lock, true);
    });
    expect(calls).toStrictEqual(['acquire']);
  });

  it('lets the screen sleep once the workout ends', () => {
    const { calls, lock } = fakeLock();
    const { rerender } = renderHook(
      ({ on }) => {
        useWakeLock(lock, on);
      },
      { initialProps: { on: true } }
    );
    rerender({ on: false });
    expect(calls).toStrictEqual(['acquire', 'release']);
  });

  it('asks again when the page shows again, as the browser drops the lock when hidden', () => {
    const { calls, lock } = fakeLock();
    renderHook(() => {
      useWakeLock(lock, true);
    });
    fireEvent(document, new Event('visibilitychange'));
    expect(calls).toStrictEqual(['acquire', 'acquire']);
  });

  it('asks for nothing with no workout', () => {
    const { calls, lock } = fakeLock();
    renderHook(() => {
      useWakeLock(lock, false);
    });
    fireEvent(document, new Event('visibilitychange'));
    expect(calls).toStrictEqual([]);
  });
});

describe('the page under a sheet or a workout', () => {
  it('does not scroll', () => {
    renderHook(() => {
      usePageLock(true);
    });
    expect(document.body).toHaveClass('no-scroll');
  });

  it('scrolls again once they close', () => {
    const { rerender } = renderHook(
      ({ locked }) => {
        usePageLock(locked);
      },
      { initialProps: { locked: true } }
    );
    rerender({ locked: false });
    expect(document.documentElement).not.toHaveClass('no-scroll');
  });
});

describe('the browser events the app follows', () => {
  const render = (sheetOpen = false) => {
    const { calls, record } = counter();
    renderHook(() => {
      useBrowserEvents(
        {
          visible: record('visible'),
          storageChanged: record('storageChanged'),
          tapped: record('tapped'),
          closeSheet: record('closeSheet'),
        },
        sheetOpen
      );
    });
    return calls;
  };

  it('reports the page showing again', () => {
    const calls = render();
    fireEvent(document, new Event('visibilitychange'));
    expect(calls).toStrictEqual(['visible']);
  });

  it('reports another tab changing the storage', () => {
    const calls = render();
    fireEvent(window, new Event('storage'));
    expect(calls).toStrictEqual(['storageChanged']);
  });

  it('reports a tap', () => {
    const calls = render();
    fireEvent.pointerDown(document);
    expect(calls).toStrictEqual(['tapped']);
  });

  it('closes an open sheet on Escape', () => {
    const calls = render(true);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(calls).toStrictEqual(['closeSheet']);
  });

  it('ignores Escape with no sheet open', () => {
    const calls = render(false);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(calls).toStrictEqual([]);
  });
});
