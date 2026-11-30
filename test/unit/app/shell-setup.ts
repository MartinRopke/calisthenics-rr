import type { Workout } from '../../../src/workout/index.ts';
import { defaultState } from '../../../src/history/index.ts';
import type { State } from '../../../src/history/index.ts';
import { createShell } from '../../../src/app/shell.ts';
import { createAppStore, initialState } from '../../../src/app/store.ts';

export const T0 = new Date('2026-11-16T10:00:00').getTime(); // WHY: a Monday.

// WHY: stand ins for the browser: the saved history and draft kept in memory, a speaker that
// records what it plays, and a clock the test moves.
export const setup = (data: State = defaultState()) => {
  const store = createAppStore(initialState(data));
  const saved: State[] = [];
  const played: string[] = [];
  const clock: { now: number; audio: string | null; woken: number; scrolled: number } = {
    now: T0,
    audio: 'running',
    woken: 0,
    scrolled: 0,
  };
  const drafts: { draft: Workout | null; saves: number } = { draft: null, saves: 0 };
  const shell = createShell({
    store,
    history: {
      save: (state) => {
        saved.push(state);
        return Promise.resolve();
      },
      saveDraft: (w) => {
        drafts.draft = w;
        drafts.saves++;
      },
      clearDraft: () => {
        drafts.draft = null;
      },
      loadDraft: () => drafts.draft,
    },
    sounds: {
      play: (name) => {
        played.push(name);
      },
      wake: () => {
        clock.woken++;
        clock.audio = 'running';
      },
      state: () => clock.audio,
    },
    now: () => clock.now,
    scrollToTop: () => {
      clock.scrolled++;
    },
  });
  return { store, shell, saved, played, clock, drafts };
};
export type Setup = ReturnType<typeof setup>;
export const state = ({ store }: Setup) => store.getState();
export const begun = (s: Setup) => {
  s.shell.today.start();
  s.shell.workout.send({ type: 'begin' });
};
