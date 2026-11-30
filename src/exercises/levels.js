import { LADDERS } from './catalog.js';

export const ladderOf = (state, slot) => {
  const L = state.levels[slot];
  const path = LADDERS[slot].paths[L.path] || LADDERS[slot].paths[LADDERS[slot].defaultPath];
  return path.levels;
};
export const currentLevel = (state, slot) => {
  const lad = ladderOf(state, slot);
  const idx = Math.max(0, Math.min(lad.length - 1, state.levels[slot].idx));
  return lad[idx];
};
