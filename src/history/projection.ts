import { parseISO, utcIso } from '../shared/index.ts';
import type { Level, Slot } from '../exercises/index.ts';
import { prescribe } from '../progression/index.ts';
import { SLOT_ORDER, isActive, warmupItems } from '../programs/index.ts';
import type { WarmupStep } from '../programs/index.ts';
import { finishWorkout } from '../workout/index.ts';
import type { FinishInput } from '../workout/index.ts';
import { applyFinish } from './sessions.ts';
import type { State } from './sessions.ts';

type Shown = { levelId: string; name: string; targets: number[] };
type ProjectedItem = {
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

const dow = (d: string): number => {
  return (parseISO(d).getUTCDay() + 6) % 7;
};
const nextDay = (d: string): string => {
  const p = parseISO(d);
  p.setUTCDate(p.getUTCDate() + 1);
  return utcIso(p);
};

// WHY: projecting a workout finishes it and applies it to a copy of the state, so it needs both the
// workout and the history modules and lives here, not in programs/. Today, when it is a workout day
// not done yet, is simulated first but left out of the list, because it already shows in "Today's
// workout".
export const projectWorkouts = (
  state: Readonly<State>,
  todayStr: string,
  count: number
): ProjectedWorkout[] => {
  let st: State = structuredClone(state);
  const out: ProjectedWorkout[] = [];
  let day = todayStr,
    guard = 0,
    k = 0;
  const doneToday = st.sessions.some((x) => {
    return x.date === todayStr;
  });
  const todayPlanned = !doneToday && dow(todayStr) % 2 === 0 && dow(todayStr) <= 4;
  let before: Partial<Record<Slot, Shown>> = {};
  SLOT_ORDER.filter((sl) => {
    return isActive(st, sl);
  }).forEach((sl) => {
    const p = prescribe(st, sl);
    before[sl] = { levelId: p.level.id, name: p.level.name, targets: p.targets.slice() };
  });
  while (out.length < count && guard++ < 60) {
    const isFirst = day === todayStr;
    if (!isFirst || todayPlanned) {
      if (dow(day) % 2 === 0 && dow(day) <= 4) {
        const items: ProjectedItem[] = [],
          logged: Partial<Record<Slot, NonNullable<FinishInput['logged'][Slot]>>> = {},
          warm = warmupItems(st);
        SLOT_ORDER.filter((sl) => {
          return isActive(st, sl);
        }).forEach((sl) => {
          const p = prescribe(st, sl);
          logged[sl] = { levelId: p.level.id, sets: p.targets.slice(), targets: p.targets.slice() };
          items.push({
            slot: sl,
            name: p.level.name,
            kind: p.level.kind,
            targets: p.targets.slice(),
            levelId: p.level.id,
            levelIdx: st.levels[sl].idx,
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
        const r = finishWorkout(st, { startedAt: ++k, logged: logged }, day, 0);
        st = applyFinish(st, r);
        r.promotions.forEach((pr) => {
          items.forEach((it) => {
            if (it.slot === pr.slot) it.promotedTo = pr.to;
          });
        });
        if (!isFirst) out.push({ date: day, items: items, warm: warm });
      }
    }
    day = nextDay(day);
  }
  return out;
};
