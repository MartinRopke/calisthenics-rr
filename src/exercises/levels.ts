import { LADDERS, SLOTS } from './catalog.ts';
import type { Ladder, Level, Levels, Slot } from './catalog.ts';

export type LevelChoice = Readonly<{ path: string; idx: number }>;
export type LevelsState<S extends Slot = Slot> = Readonly<{
  levels: Readonly<Record<S, LevelChoice>>;
}>;

const ladders: Readonly<Record<Slot, Ladder>> = LADDERS;

export const ladderOf = <S extends Slot>(state: LevelsState<S>, slot: S): Levels => {
  const L = state.levels[slot];
  const ladder = ladders[slot];
  const path = ladder.paths[L.path] ?? ladder.paths[ladder.defaultPath];
  // WHY: the catalog test keeps every default path among the paths, so this only fires on a broken
  // catalog, and it says which ladder broke.
  if (!path) throw new Error('The ' + slot + ' ladder has no ' + ladder.defaultPath + ' path');
  return path.levels;
};
export const currentLevel = <S extends Slot>(state: LevelsState<S>, slot: S): Level => {
  const lad = ladderOf(state, slot);
  const idx = Math.max(0, Math.min(lad.length - 1, state.levels[slot].idx));
  return lad[idx] ?? lad[0];
};

export const isSlot = (key: string): key is Slot => Object.hasOwn(ladders, key);

// WHY: a level named after its exercise, such as Squat, needs no exercise name beside it.
export const namesItsExercise = (slot: Slot, levelName: string): boolean =>
  SLOTS[slot].label.toLowerCase() === levelName.toLowerCase();
