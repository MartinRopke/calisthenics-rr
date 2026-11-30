import { useEffect } from 'react';
import type { WakeLock } from './wake-lock.ts';

// WHY: the hooks that tie the app to the browser: timers, the screen wake lock, the page scroll
// and the document events. They live in the shell, so the screens stay free of them.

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
// it is asked for again when the page shows.
export const useWakeLock = (lock: WakeLock, on: boolean): void => {
  useEffect(() => {
    if (!on) return;
    lock.acquire();
    const again = () => {
      if (!document.hidden) lock.acquire();
    };
    document.addEventListener('visibilitychange', again);
    return () => {
      document.removeEventListener('visibilitychange', again);
      lock.release();
    };
  }, [lock, on]);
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
