import { WARMUP } from '../programs/index.ts';
import type { WarmupItem, WarmupStep } from '../programs/index.ts';
import { nextIndex } from './lookups.ts';
import type { Logged, Workout } from './types.ts';

const warmup: readonly WarmupItem[] = WARMUP;

// WHY: leaving a workout with sets done offers to save them, and one with none only to leave.
export const hasLoggedSets = (w: Workout): boolean =>
  Object.values(w.logged).some((logged) => logged.sets.length > 0);

// WHY: a workout is over once it shows its summary. It stays on screen until it is closed.
export const isOver = (w: Workout): boolean => w.phase === 'summary';

// WHY: the timers count while the workout goes on, and stop while it is paused or over.
export const isTicking = (w: Workout): boolean => !isOver(w) && !w.pausedAt;

// WHY: the summary gives the length in whole minutes, and a short workout still took one.
export const summaryMinutes = (durationSec: number): number =>
  Math.max(1, Math.round(durationSec / 60));

export type SetOutcome = 'hit' | 'missed' | 'skipped';

// WHY: the summary marks each set as hit or missed. A missed set stores one step below its target
// (`setResult`), so the stored number alone does not say what was asked.
export const setOutcomes = (
  entry: Readonly<{ sets: readonly (number | null)[]; targets: readonly number[] }>
): readonly SetOutcome[] =>
  entry.sets.map((done, i) => {
    if (done === null) return 'skipped';
    return done >= (entry.targets[i] ?? 0) ? 'hit' : 'missed';
  });

// WHY: the warm-up item on screen. Past the last item, the last one stays until the sets begin.
export const warmupIndex = (w: Workout): number => Math.min(w.warmI, w.warmup.length - 1);
export const currentWarmupItem = (w: Workout): WarmupStep | undefined => w.warmup[warmupIndex(w)];

// WHY: the target of a set, counted from 1 as the screen shows it.
export const targetOf = (logged: Pick<Logged, 'targets'>, set: number): number =>
  logged.targets[set - 1] ?? 0;

// WHY: the video a screen of the workout shows, by its key in the videos. The screen keeps the
// player while the video stays the same, so it does not reload between a set and its rest.
export const screenVideo = (w: Workout): string | null => {
  switch (w.phase) {
    case 'warmup': {
      const item = currentWarmupItem(w);
      return item?.q ? 'w.' + item.id : null;
    }
    case 'set': {
      const step = w.steps[w.i];
      return step ? (w.logged[step.slot]?.level.id ?? null) : null;
    }
    case 'rest': {
      const step = w.steps[nextIndex(w, w.i + 1)];
      return step ? (w.logged[step.slot]?.level.id ?? null) : null;
    }
    case 'summary':
      return null;
  }
};

type SwapChoices = Readonly<{
  base: string;
  picked: string;
  alts: readonly Readonly<{ id: string; label: string }>[];
}>;

// WHY: a warm-up item of the guide may have swaps for when the equipment is missing. The item in
// the workout is the guide item, or the swap in use, which names the guide item as its base.
export const swapChoices = (item: WarmupStep): SwapChoices | null => {
  const base = warmup.find((w) => w.id === (item.base ?? item.id));
  if (!base?.alts) return null;
  return {
    base: base.id,
    picked: item.base ? item.id : '',
    alts: base.alts.map((a) => ({ id: a.id, label: a.label ?? a.name })),
  };
};
