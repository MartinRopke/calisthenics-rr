import type { Slot } from '../exercises/index.ts';
import { prescribe } from '../progression/index.ts';
import type { ProgressState } from '../progression/index.ts';
import type { Workout, WorkoutEvent } from './types.ts';

type ChangeLevel = Extract<WorkoutEvent, { type: 'changeLevel' }>;

// WHY: once a set of an exercise is done, its level stays until the next workout.
export const levelLocked = (w: Workout, slot: Slot): boolean =>
  Boolean(w.logged[slot]?.sets.length);

// WHY: a level picked during a workout reaches the workout in progress with the targets the
// history now prescribes for it. The state is the history after the change.
export const changeLevelEvent = <S extends Slot>(
  state: ProgressState<S>,
  slot: S,
  idx: number
): ChangeLevel => {
  const { level, targets } = prescribe(state, slot);
  return { type: 'changeLevel', slot, idx, prescription: { level, targets } };
};
