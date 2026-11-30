import { clockOf, nextIndex, target, warmGoal } from './lookups.ts';
import type { Phase, Workout } from './types.ts';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type Readout = Readonly<{
  phase: Phase;
  remaining: number | null;
  total: number | null;
  countdown: number;
  progress: Readonly<{ done: number; total: number }>;
  next: number;
}>;

export const readout = (w: Workout, now: number): Readout => {
  const clock = clockOf(w, now);
  const wn = w.warmup.length,
    totalUnits = wn + w.steps.length;
  let done;
  if (w.phase === 'summary') done = totalUnits;
  else if (w.phase === 'warmup') done = Math.min(w.warmI, wn);
  else done = wn + w.i + (w.phase === 'rest' ? 1 : 0);
  const out: Mutable<Readout> = {
    phase: w.phase,
    remaining: null,
    total: null,
    countdown: 0,
    progress: { done, total: totalUnits },
    next: w.phase === 'rest' ? nextIndex(w, w.i + 1) : -1,
  };
  const timed = (total: number, elapsed: number) => {
    out.total = total;
    out.remaining = total - elapsed;
    out.countdown = elapsed < 0 ? Math.ceil(-elapsed) : 0;
  };
  if (w.phase === 'rest') {
    out.total = w.restTotal;
    out.remaining = (w.restEnd - clock) / 1000;
  } else if (w.phase === 'warmup' && w.warmEnd > 0) {
    const g = warmGoal(w);
    timed(g, g - (w.warmEnd - clock) / 1000);
  } else if (w.phase === 'set' && w.holdStart) {
    timed(w.holdTotal || target(w), (clock - w.holdStart) / 1000);
  }
  return out;
};
