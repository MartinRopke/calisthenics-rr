import { currentLevel } from '../exercises/index.ts';

const lastEntry = (state, slot, levelId) => {
  let best = null;
  for (let i = 0; i < state.sessions.length; i++) {
    const e = state.sessions[i].entries && state.sessions[i].entries[slot];
    if (!e || e.levelId !== levelId || !e.sets || !e.sets.length) continue;
    if (!best || state.sessions[i].date >= best.date)
      best = { date: state.sessions[i].date, entry: e };
  }
  return best;
};

const clamp = (x, lo, hi) => {
  return Math.max(lo, Math.min(hi, x));
};

// WHY: what was done above or below a target never changes it (ADR 0011). Old entries saved without
// targets fall back to what was done.
export const targetsFor = (level, last) => {
  const n = 3,
    out = [];
  let i;
  if (!last) {
    for (i = 0; i < n; i++) out.push(level.lo);
    return out;
  }
  const e = last.entry;
  let clean = e.sets.length >= n;
  for (i = 0; i < Math.min(n, e.sets.length); i++) {
    if (e.targets && e.sets[i] < e.targets[i]) clean = false;
  }
  for (i = 0; i < n; i++) {
    const base = e.targets?.[i] ?? (i < e.sets.length ? e.sets[i] : level.lo);
    out.push(clamp(clean ? base + level.step : base, level.lo, level.hi));
  }
  return out;
};

// WHY: a miss stores one step below the target, so `sets` stays numeric for the history and for the
// "all targets hit" check.
export const setResult = (level, target, hit) => {
  return hit ? target : Math.max(0, target - level.step);
};

export const prescribe = (state, slot) => {
  const level = currentLevel(state, slot);
  const last = lastEntry(state, slot, level.id);
  return { slot: slot, level: level, targets: targetsFor(level, last), first: !last, last: last };
};
