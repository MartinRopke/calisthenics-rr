import { parseISO, utcIso } from '../shared/index.js';
import { prescribe } from '../progression/index.js';
import { SLOT_ORDER, isActive, warmupItems } from '../programs/index.js';
import { finishWorkout } from '../workout/index.js';
import { applyFinish } from './sessions.js';

// WHY: projecting a workout finishes it and applies it to a copy of the state, so it needs both the
// workout and the history modules and lives here, not in programs/. Today, when it is a workout day
// not done yet, is simulated first but left out of the list, because it already shows in "Today's
// workout".
export const projectWorkouts = (state, todayStr, count) => {
  const st = JSON.parse(JSON.stringify(state)),
    out = [];
  let day = todayStr,
    guard = 0,
    k = 0;
  const doneToday = st.sessions.some((x) => {
    return x.date === todayStr;
  });
  const dow = (d) => {
    return (parseISO(d).getUTCDay() + 6) % 7;
  };
  const nextDay = (d) => {
    const p = parseISO(d);
    p.setUTCDate(p.getUTCDate() + 1);
    return utcIso(p);
  };
  const todayPlanned = !doneToday && dow(todayStr) % 2 === 0 && dow(todayStr) <= 4;
  let before = {};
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
        const items = [],
          logged = {},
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
        const now = {};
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
        Object.assign(st, applyFinish(st, r));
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
