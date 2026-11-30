import { ladderOf } from '../exercises/index.js';

const mastered = (level, sets) => {
  if (!sets || sets.length < 3) return false;
  for (let i = 0; i < sets.length; i++) if (sets[i] < level.hi) return false;
  return true;
};

export const finishWorkout = (state, W, date, durationSec) => {
  const entries = {},
    promotions = [],
    levels = {};
  for (const slot of Object.keys(state.levels)) levels[slot] = { ...state.levels[slot] };
  for (const slot of Object.keys(W.logged)) {
    const l = W.logged[slot];
    if (!l.sets || !l.sets.length) continue;
    const lad = ladderOf(state, slot);
    const idx = lad.findIndex((x) => x.id === l.levelId);
    if (idx < 0) continue;
    const level = lad[idx];
    const e = {
      levelId: level.id,
      name: level.name,
      kind: level.kind,
      perSide: level.perSide,
      sets: l.sets.slice(),
      targets: l.targets.slice(),
    };
    if (mastered(level, e.sets) && idx < lad.length - 1) {
      e.promotedTo = lad[idx + 1].name;
      levels[slot].idx = idx + 1;
      promotions.push({ slot, from: level.name, to: lad[idx + 1].name });
    }
    entries[slot] = e;
  }
  const session = Object.keys(entries).length
    ? {
        id: 's' + date + '-' + (W.startedAt || Date.now()),
        date,
        durationSec: durationSec || 0,
        entries,
        warmup: W.warmDone || 0,
      }
    : null;
  return { session, levels, promotions };
};
