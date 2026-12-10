import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { YT_ORIGIN, videoCommand } from '../../../src/exercises/index.ts';
import { PlayerCaptions, Video } from '../../../src/exercises/ui.ts';
import {
  useBrowserEvents,
  usePageLock,
  usePressFeel,
  usePlayerCaptions,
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

  it('asks again on a tap, since Safari grants the lock only during a tap', () => {
    const { calls, lock } = fakeLock();
    renderHook(() => {
      useWakeLock(lock, true);
    });
    fireEvent.click(document.body);
    expect(calls).toStrictEqual(['acquire', 'acquire']);
  });

  it('asks for nothing with no workout', () => {
    const { calls, lock } = fakeLock();
    renderHook(() => {
      useWakeLock(lock, false);
    });
    fireEvent(document, new Event('visibilitychange'));
    fireEvent.click(document.body);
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

describe('the captions of a video player', () => {
  const TITLE = 'Diamond Pushups Explained (Most People Do These Wrong)';
  const UNLOAD = videoCommand('unloadModule', ['captions']);
  const renderVideo = () =>
    render(
      <PlayerCaptions value={usePlayerCaptions}>
        <Video videoKey="pushup.dia" query="Diamond push-up tutorial" />
      </PlayerCaptions>
    );
  // WHY: jsdom loads no page in a frame, so the test fires the load itself and watches what the
  // player window is told.
  const player = () => {
    const frame = screen.getByTitle<HTMLIFrameElement>(TITLE);
    const win = frame.contentWindow;
    if (!win) throw new Error('The player frame has no window');
    return { frame, post: vi.spyOn(win, 'postMessage'), win };
  };
  const unloads = (post: ReturnType<typeof player>['post']) =>
    post.mock.calls.filter(([msg]) => msg === UNLOAD).length;

  it('tells the player to unload its captions once it loads', () => {
    renderVideo();
    const { frame, post } = player();
    fireEvent.load(frame);
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(post).toHaveBeenCalledWith(UNLOAD, YT_ORIGIN);
  });

  it('tells the player again when it reports ready after the load', () => {
    renderVideo();
    const { frame, post, win } = player();
    fireEvent.load(frame);
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: JSON.stringify({ event: 'onReady' }),
          origin: YT_ORIGIN,
          source: win,
        })
      );
      vi.advanceTimersByTime(0);
    });
    expect(unloads(post)).toBe(2);
  });

  it('ignores a ready report from another origin', () => {
    renderVideo();
    const { frame, post, win } = player();
    fireEvent.load(frame);
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: JSON.stringify({ event: 'onReady' }),
          origin: 'https://example.com',
          source: win,
        })
      );
      vi.advanceTimersByTime(0);
    });
    expect(unloads(post)).toBe(1);
  });

  it('keeps telling the player for a while, since it may ignore the first tries', () => {
    renderVideo();
    const { frame, post } = player();
    fireEvent.load(frame);
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    expect(unloads(post)).toBe(14);
  });

  it('stops telling the player once the box is gone', () => {
    const { unmount } = renderVideo();
    const { frame, post } = player();
    fireEvent.load(frame);
    unmount();
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    expect(unloads(post)).toBe(0);
  });
});

describe('the feel of a pressed button', () => {
  const pressable = () => {
    renderHook(() => {
      usePressFeel();
    });
    render(<button>Hit target</button>);
    return screen.getByRole('button', { name: 'Hit target' });
  };

  it('marks a button pressed while the pointer is down', () => {
    const button = pressable();
    fireEvent.pointerDown(button);
    expect(button).toHaveClass('pressed');
  });

  it('keeps a quick click pressed for a moment, so the press shows', () => {
    const button = pressable();
    fireEvent.pointerDown(button);
    fireEvent.pointerUp(button);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(button).toHaveClass('pressed');
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(button).not.toHaveClass('pressed');
  });

  it('lets go at once of a button held longer than the moment', () => {
    const button = pressable();
    fireEvent.pointerDown(button);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    fireEvent.pointerUp(button);
    expect(button).not.toHaveClass('pressed');
  });

  it('leaves a disabled button alone', () => {
    const button = pressable();
    button.setAttribute('disabled', '');
    fireEvent.pointerDown(button);
    expect(button).not.toHaveClass('pressed');
  });
});
