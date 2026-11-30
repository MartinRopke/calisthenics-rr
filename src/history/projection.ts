import { addDays } from '../shared/index.ts';
import type { Level, Slot } from '../exercises/index.ts';
import { prescribe } from '../progression/index.ts';
import { SLOT_ORDER, isActive, isTrainingDay, warmupItems } from '../programs/index.ts';
import type { WarmupStep } from '../programs/index.ts';
import { finishWorkout } from '../workout/index.ts';
import type { FinishInput } from '../workout/index.ts';
import { applyFinish } from './sessions.ts';
import type { State } from './sessions.ts';

type Shown = { levelId: string; name: string; targets: number[] };
export type ProjectedItem = {
  slot: Slot;
  name: string;
  kind: Level['kind'];
  targets: number[];
  levelId: string;
  levelIdx: number;
  prev?: Readonly<{ name: string; targets: number[] }> | null;
  change?: 'level' | 'targets' | null;
  promotedTo?: string;
};
type ProjectedWorkout = Readonly<{
  date: string;
  items: ProjectedItem[];
  warm: readonly WarmupStep[];
}>;

// WHY: projecting a workout finishes it and applies it to a copy of the state, so it needs both the
// workout and the history modules and lives here, not in programs/. Today, when it is a workout day
// not done yet, is simulated first but left out of the list, because it already shows in "Today's
// workout".
export const projectWorkouts = (
  state: Readonly<State>,
  todayStr: string,
  count: number
): ProjectedWorkout[] => {
  let simulated: State = structuredClone(state);
  const out: ProjectedWorkout[] = [];
  let day = todayStr,
    guard = 0,
    fakeStartedAt = 0;
  const doneToday = simulated.sessions.some((x) => {
    return x.date === todayStr;
  });
  const todayPlanned = !doneToday && isTrainingDay(todayStr);
  let before: Partial<Record<Slot, Shown>> = {};
  SLOT_ORDER.filter((sl) => {
    return isActive(simulated, sl);
  }).forEach((sl) => {
    const p = prescribe(simulated, sl);
    before[sl] = { levelId: p.level.id, name: p.level.name, targets: p.targets.slice() };
  });
  while (out.length < count && guard++ < 60) {
    const isFirst = day === todayStr;
    if (!isFirst || todayPlanned) {
      if (isTrainingDay(day)) {
        const items: ProjectedItem[] = [],
          logged: Partial<Record<Slot, NonNullable<FinishInput['logged'][Slot]>>> = {},
          warm = warmupItems(simulated);
        SLOT_ORDER.filter((sl) => {
          return isActive(simulated, sl);
        }).forEach((sl) => {
          const p = prescribe(simulated, sl);
          logged[sl] = { levelId: p.level.id, sets: p.targets.slice(), targets: p.targets.slice() };
          items.push({
            slot: sl,
            name: p.level.name,
            kind: p.level.kind,
            targets: p.targets.slice(),
            levelId: p.level.id,
            levelIdx: simulated.levels[sl].idx,
          });
        });
        const now: Partial<Record<Slot, Shown>> = {};
        items.forEach((it) => {
          const pv = before[it.slot];
          it.prev = pv ? { name: pv.name, targets: pv.targets.slice() } : null;
          it.change = !pv
            ? null
            : pv.levelId !== it.levelId
              ? 'level'
              : pv.targets.join() !== it.targets.join()
                ? 'targets'
                : null;
          now[it.slot] = { levelId: it.levelId, name: it.name, targets: it.targets.slice() };
        });
        before = now;
        const r = finishWorkout(simulated, { startedAt: ++fakeStartedAt, logged: logged }, day, 0);
        simulated = applyFinish(simulated, r);
        r.promotions.forEach((pr) => {
          items.forEach((it) => {
            if (it.slot === pr.slot) it.promotedTo = pr.to;
          });
        });
        if (!isFirst) out.push({ date: day, items: items, warm: warm });
      }
    }
    day = addDays(day, 1);
  }
  return out;
};

// WHY: Today shows the session done today, if any, and the next workouts. projectWorkouts never
// lists today, so nothing is dropped here.
export const todayProjection = (state: Readonly<State>, todayStr: string) => ({
  doneToday: state.sessions.findLast((s) => s.date === todayStr),
  proj: projectWorkouts(state, todayStr, 3),
});
