import { ladderOf } from '../exercises/index.ts';
import type { Level, LevelChoice, LevelsState, Slot } from '../exercises/index.ts';
import { SLOT_ORDER } from '../programs/index.ts';

type Entry = {
  levelId: string;
  name: string;
  kind: Level['kind'];
  perSide: boolean;
  sets: (number | null)[];
  targets: number[];
  promotedTo?: string;
};
export type Session = {
  id: string;
  date: string;
  durationSec: number;
  entries: Partial<Record<Slot, Entry>>;
  warmup: number;
};
type Promotion = Readonly<{ slot: Slot; from: string; to: string }>;
export type FinishResult = Readonly<{
  session: Session | null;
  levels: Record<Slot, LevelChoice>;
  promotions: readonly Promotion[];
}>;
type LoggedSets = Readonly<{
  levelId: string;
  sets: readonly (number | null)[];
  targets: readonly number[];
}>;
export type FinishInput = Readonly<{
  startedAt: number;
  logged: Readonly<Partial<Record<Slot, LoggedSets>>>;
  warmDone?: number;
  hasRings?: boolean;
  hasAnchor?: boolean;
}>;

const mastered = (level: Level, sets: readonly (number | null)[]): boolean => {
  if (sets.length < 3) return false;
  for (const done of sets) if ((done ?? 0) < level.hi) return false;
  return true;
};

// WHY: without the equipment the next level needs, the exercise stays on its level, as the plank
// does until the rollouts and the single leg deadlift until the nordic curls.
const hasEquipment = (W: FinishInput, next: Level): boolean =>
  (W.hasRings === true || !next.needsRings) && (W.hasAnchor === true || !next.needsAnchor);

export const finishWorkout = (
  state: LevelsState,
  W: FinishInput,
  date: string,
  durationSec: number
): FinishResult => {
  const entries: Partial<Record<Slot, Entry>> = {},
    promotions: Promotion[] = [],
    levels: Record<Slot, LevelChoice> = { ...state.levels };
  for (const slot of SLOT_ORDER) {
    const l = W.logged[slot];
    if (!l?.sets.length) continue;
    const lad = ladderOf(state, slot);
    const idx = lad.findIndex((x) => x.id === l.levelId);
    const level = lad[idx];
    if (!level) continue;
    const e: Entry = {
      levelId: level.id,
      name: level.name,
      kind: level.kind,
      perSide: level.perSide,
      sets: l.sets.slice(),
      targets: l.targets.slice(),
    };
    const next = lad[idx + 1];
    if (next && mastered(level, e.sets) && hasEquipment(W, next)) {
      e.promotedTo = next.name;
      levels[slot] = { ...levels[slot], idx: idx + 1 };
      promotions.push({ slot, from: level.name, to: next.name });
    }
    entries[slot] = e;
  }
  const session = Object.keys(entries).length
    ? {
        id: 's' + date + '-' + String(W.startedAt),
        date,
        durationSec: durationSec || 0,
        entries,
        warmup: W.warmDone ?? 0,
      }
    : null;
  return { session, levels, promotions };
};
