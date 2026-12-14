import { addDays } from '../shared/index.ts';
import type { Level, Slot } from '../exercises/index.ts';
import { prescribe } from '../progression/index.ts';
import { SLOT_ORDER, isActive, isTrainingDay, warmupItems } from '../programs/index.ts';
import type { WarmupItem, WarmupStep } from '../programs/index.ts';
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
  // WHY: how much the first target went up since the workout before, in reps or seconds.
  added?: number;
  promotedTo?: string;
};
export type ProjectedWorkout = Readonly<{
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
          if (pv && it.change === 'targets') it.added = (it.targets[0] ?? 0) - (pv.targets[0] ?? 0);
          now[it.slot] = { levelId: it.levelId, name: it.name, targets: it.targets.slice() };
        });
        before = now;
        const r = finishWorkout(
          simulated,
          {
            startedAt: ++fakeStartedAt,
            logged: logged,
            hasRings: simulated.settings.hasRings,
            hasAnchor: simulated.settings.hasAnchor,
          },
          day,
          0
        );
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

const UPCOMING = 3;

// WHY: Today shows the session done today, if any, the next workouts to pick from, and a preview of
// the picked one. projectWorkouts never lists today, so nothing is dropped here. A picked day past
// the end of the list shows today again.
export const todayProjection = (state: Readonly<State>, todayStr: string, picked: number) => {
  const upcoming = projectWorkouts(state, todayStr, UPCOMING);
  const shownDay = picked > upcoming.length ? 0 : picked;
  const preview = shownDay > 0 ? upcoming[shownDay - 1] : undefined;
  return {
    doneToday: state.sessions.findLast((s) => s.date === todayStr),
    upcoming,
    shownDay,
    preview,
    // WHY: a future day picked on Today shows the warm-up of that day.
    warmup: preview ? preview.warm : warmupItems(state),
  };
};

// WHY: a warm-up item opened from Today is the one of the day Today shows.
export const shownWarmupItem = (
  state: Readonly<State>,
  todayStr: string,
  picked: number,
  id: string
): WarmupItem | undefined =>
  todayProjection(state, todayStr, picked).warmup.find((w) => w.id === id);
