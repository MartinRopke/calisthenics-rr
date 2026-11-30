import { weekStartISO, weekStarts } from '../shared/index.ts';

export const weeklyCounts = (sessions, nWeeks, todayStr) => {
  const weeks = weekStarts(nWeeks, todayStr).map((start) => {
    return { start: start, n: 0 };
  });
  sessions.forEach((s) => {
    const ws = weekStartISO(s.date);
    for (let j = 0; j < weeks.length; j++) if (weeks[j].start === ws) weeks[j].n++;
  });
  return weeks;
};

// WHY: the current week never breaks the streak while it is unfinished, and adds to it once it meets
// the goal.
export const weekStreak = (weeks) => {
  let streak = 0;
  for (let i = weeks.length - 1; i >= 0; i--) {
    if (weeks[i].goalMet) streak++;
    else if (!weeks[i].current) break;
  }
  return streak;
};
