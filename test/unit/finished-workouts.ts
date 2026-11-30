import { isSlot } from '../../src/exercises/index.ts';
import type { Slot } from '../../src/exercises/index.ts';
import { prescribe } from '../../src/progression/index.ts';
import { finishWorkout } from '../../src/workout/index.ts';
import { applyFinish } from '../../src/history/index.ts';
import type { State } from '../../src/history/index.ts';

type Done = Parameters<typeof finishWorkout>[1];

// WHY: a workout that logged the given sets at today's prescription, ready for finishWorkout.
export const mkW = (state: State, sets: Partial<Record<Slot, number[]>>): Done => {
  const logged: Partial<Record<Slot, NonNullable<Done['logged'][Slot]>>> = {};
  Object.entries(sets).forEach(([s, done]) => {
    if (!isSlot(s)) return;
    const p = prescribe(state, s);
    logged[s] = { levelId: p.level.id, sets: done, targets: p.targets };
  });
  return { startedAt: 1, logged, warmDone: 4 };
};

// WHY: applies the result to `state` in place, as the shell does.
export const finish = (state: State, W: Done, date: string, dur: number) => {
  const r = finishWorkout(state, W, date, dur);
  Object.assign(state, applyFinish(state, r));
  return r;
};
