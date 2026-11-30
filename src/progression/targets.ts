import { currentLevel } from '../exercises/index.ts';
import type { Level, LevelsState, Slot } from '../exercises/index.ts';

export type TargetRange = Readonly<Pick<Level, 'lo' | 'hi' | 'step'>>;
// WHY: a set left empty by a level change during the workout is stored as null.
type StoredSets = readonly (number | null)[];
type StoredEntry = Readonly<{
  levelId?: string;
  sets?: StoredSets;
  targets?: readonly number[];
}>;
type StoredSession = Readonly<{
  date: string;
  entries?: Readonly<Partial<Record<Slot, StoredEntry>>>;
}>;
export type LastEntry = Readonly<{
  date: string;
  entry: StoredEntry & Readonly<{ sets: StoredSets }>;
}>;
export type ProgressState<S extends Slot = Slot> = LevelsState<S> &
  Readonly<{ sessions: readonly StoredSession[] }>;
export type Prescription = Readonly<{
  slot: Slot;
  level: Level;
  targets: readonly number[];
  first: boolean;
  last: LastEntry | null;
}>;

const lastEntry = <S extends Slot>(
  state: ProgressState<S>,
  slot: S,
  levelId: string
): LastEntry | null => {
  let best: LastEntry | null = null;
  for (const session of state.sessions) {
    const e = session.entries?.[slot];
    const sets = e?.sets;
    if (!e || e.levelId !== levelId || !sets?.length) continue;
    if (!best || session.date >= best.date) best = { date: session.date, entry: { ...e, sets } };
  }
  return best;
};

const clamp = (x: number, lo: number, hi: number): number => {
  return Math.max(lo, Math.min(hi, x));
};

// WHY: what was done above or below a target never changes it (ADR 0011). Old entries saved without
// targets fall back to what was done.
export const targetsFor = (
  level: TargetRange,
  last: Pick<LastEntry, 'entry'> | null
): readonly number[] => {
  const n = 3,
    out: number[] = [];
  let i;
  if (!last) {
    for (i = 0; i < n; i++) out.push(level.lo);
    return out;
  }
  const e = last.entry;
  let clean = e.sets.length >= n;
  for (const [k, done] of e.sets.slice(0, n).entries()) {
    const target = e.targets?.[k];
    if (target !== undefined && (done ?? 0) < target) clean = false;
  }
  for (i = 0; i < n; i++) {
    const base = e.targets?.[i] ?? e.sets[i] ?? level.lo;
    out.push(clamp(clean ? base + level.step : base, level.lo, level.hi));
  }
  return out;
};

// WHY: a miss stores one step below the target, so `sets` stays numeric for the history and for the
// "all targets hit" check.
export const setResult = (level: TargetRange, target: number, hit: boolean): number => {
  return hit ? target : Math.max(0, target - level.step);
};

export const prescribe = <S extends Slot>(state: ProgressState<S>, slot: S): Prescription => {
  const level = currentLevel(state, slot);
  const last = lastEntry(state, slot, level.id);
  return { slot: slot, level: level, targets: targetsFor(level, last), first: !last, last: last };
};
