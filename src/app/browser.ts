import { useCallback, useEffect, useRef } from 'react';
import {
  CAPTION_RETRIES_MS,
  PLAYER_LISTENING,
  YT_ORIGIN,
  isPlayerReady,
  videoCommand,
} from '../exercises/index.ts';
import type { WakeLock } from './wake-lock.ts';

// WHY: the hooks that tie the app to the browser: timers, the screen wake lock, the page scroll,
// the document events and the messages of the video player. They live in the shell, so the
// screens stay free of them.

const TICK_MS = 250;

// WHY: the rest, the holds and the warm-up timers count by the clock, and a tick four times a
// second moves the workout on and keeps the numbers on screen in step.
export const useWorkoutTick = (tick: () => void, running: boolean): void => {
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(tick, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, [tick, running]);
};

// WHY: the screen stays on during a workout. The browser drops the lock when the page hides, so
// it is asked for again when the page shows. Safari also drops it on its own and grants it only
// during a tap, so every tap asks again; a lock already held is not asked for twice.
export const useWakeLock = (lock: WakeLock, on: boolean): void => {
  useEffect(() => {
    if (!on) return;
    lock.acquire();
    const again = () => {
      if (!document.hidden) lock.acquire();
    };
    document.addEventListener('visibilitychange', again);
    document.addEventListener('click', again, true);
    return () => {
      document.removeEventListener('visibilitychange', again);
      document.removeEventListener('click', again, true);
      lock.release();
    };
  }, [lock, on]);
};

// WHY: a click takes about 100 ms, too short to see a button sink. A pressed button keeps its
// pressed class at least this long, and the style sinks it slowly and lets it rise slower.
const PRESS_MIN_MS = 170;

export const usePressFeel = (): void => {
  useEffect(() => {
    let held: { button: Element; at: number } | null = null;
    const down = (e: PointerEvent) => {
      const button = e.target instanceof Element ? e.target.closest('button') : null;
      if (!button || button.disabled) return;
      button.classList.add('pressed');
      held = { button, at: performance.now() };
    };
    const up = () => {
      if (!held) return;
      const { button, at } = held;
      held = null;
      const wait = PRESS_MIN_MS - (performance.now() - at);
      if (wait <= 0) button.classList.remove('pressed');
      else
        setTimeout(() => {
          button.classList.remove('pressed');
        }, wait);
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
    };
  }, []);
};

// WHY: the page under a sheet or a workout does not scroll.
export const usePageLock = (locked: boolean): void => {
  useEffect(() => {
    document.documentElement.classList.toggle('no-scroll', locked);
    document.body.classList.toggle('no-scroll', locked);
  }, [locked]);
};

interface BrowserEvents {
  readonly visible: () => void;
  readonly storageChanged: () => void;
  readonly tapped: () => void;
  readonly closeSheet: () => void;
}

// WHY: the page showing again, another tab changing the storage, a tap and Escape over a sheet.
export const useBrowserEvents = (events: BrowserEvents, sheetOpen: boolean): void => {
  useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden) events.visible();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sheetOpen) events.closeSheet();
    };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('pointerdown', events.tapped);
    document.addEventListener('keydown', onKey);
    window.addEventListener('storage', events.storageChanged);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('pointerdown', events.tapped);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('storage', events.storageChanged);
    };
  }, [events, sheetOpen]);
};

// WHY: cc_load_policy=0 in the URL is only a default, so after the player loads (and again when it
// reports ready) it is told, on the retry schedule of youtube.ts, to unload its captions module.
// It hands back a way to stop telling it, for when the player goes away.
const muteCaptions = (frame: HTMLIFrameElement): (() => void) => {
  const send = () => {
    const w = frame.contentWindow;
    if (!w) return;
    w.postMessage(PLAYER_LISTENING, YT_ORIGIN);
    w.postMessage(videoCommand('unloadModule', ['captions']), YT_ORIGIN);
  };
  const timers = CAPTION_RETRIES_MS.map((ms) => setTimeout(send, ms));
  return () => {
    timers.forEach(clearTimeout);
  };
};

// WHY: the captions of a video player stay off. It returns what the player calls each time its
// frame loads, and it listens for the one onReady the player reports once it was told on load that
// the page listens. Everything stops with the player.
export const usePlayerCaptions = (): ((frame: HTMLIFrameElement) => void) => {
  const player = useRef<{ frame: HTMLIFrameElement | null; stops: (() => void)[] }>({
    frame: null,
    stops: [],
  });
  useEffect(() => {
    let ready = false;
    const current = player.current;
    const onMessage = (e: MessageEvent) => {
      const frame = current.frame;
      if (ready || !frame || e.origin !== YT_ORIGIN || e.source !== frame.contentWindow) return;
      if (!isPlayerReady(e.data)) return;
      ready = true;
      current.stops.push(muteCaptions(frame));
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      current.stops.forEach((stop) => {
        stop();
      });
    };
  }, []);
  return useCallback((frame: HTMLIFrameElement) => {
    player.current.frame = frame;
    player.current.stops.push(muteCaptions(frame));
  }, []);
};
