import type { Slot } from '../exercises/index.ts';
import type { Step } from '../programs/index.ts';
import type { Logged, Workout } from './types.ts';

export const clockOf = (w: Workout, now: number): number => w.pausedAt || now;
// WHY: the steps and the logged exercises come from the same state, so these lookups only fail on a
// corrupt workout, and the error says what is missing.
export const stepAt = (w: Workout, i: number): Step => {
  const st = w.steps[i];
  if (!st) throw new Error('The workout has no step ' + String(i));
  return st;
};
export const curStep = (w: Workout): Step => stepAt(w, w.i);
export const loggedOf = (w: Workout, slot: Slot): Logged => {
  const L = w.logged[slot];
  if (!L) throw new Error('The workout has no ' + slot + ' exercise');
  return L;
};
export const target = (w: Workout): number => {
  const st = curStep(w);
  return loggedOf(w, st.slot).targets[st.set - 1] ?? 0;
};
export const nextIndex = (w: Workout, from: number): number => {
  for (let i = from; i < w.steps.length; i++) if (!w.skipped.includes(stepAt(w, i).slot)) return i;
  return -1;
};

export const warmGoal = (w: Workout): number => w.warmTotal || (w.warmup[w.warmI]?.secs ?? 0);
