import { parseISO, dayDiff, utcIso, weekStartISO, weekStarts } from '../shared/index.js';

export const weekCalendar = (sessions, nWeeks, todayStr, goal) => {
  const trained = new Set(sessions.map((s) => s.date));
  const thisWeek = weekStartISO(todayStr);
  return weekStarts(nWeeks, todayStr).map((start) => {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const p = parseISO(start);
      p.setUTCDate(p.getUTCDate() + i);
      const date = utcIso(p);
      days.push({
        date: date,
        trained: trained.has(date),
        state: date < todayStr ? 'past' : date === todayStr ? 'today' : 'future',
      });
    }
    const n = days.filter((d) => d.trained).length;
    return { start: start, days: days, n: n, goalMet: n >= goal, current: start === thisWeek };
  });
};

export const scheduleHint = (sessions, todayStr) => {
  let last = null;
  sessions.forEach((s) => {
    if (!last || s.date > last) last = s.date;
  });
  const dow = (parseISO(todayStr).getUTCDay() + 6) % 7; // WHY: shifts the week so Monday is 0.
  const gap = last ? dayDiff(todayStr, last) : null;
  if (gap === 0) return { kind: 'done', text: 'You already trained today.' };
  if (gap === 1)
    return {
      kind: 'rest',
      text: 'You trained yesterday. The guide asks for at least one day between workouts.',
    };
  if (dow === 0 || dow === 2 || dow === 4)
    return { kind: 'go', text: 'Today is a full routine day.' };
  return {
    kind: 'off',
    text: 'Today is a skill, mobility or rest day. You can still train if you want.',
  };
};
