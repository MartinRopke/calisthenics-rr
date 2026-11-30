import { weekStartISO, weekStarts } from '../shared/index.ts';

type WeekCount = { start: string; n: number };
type WeekGoal = Readonly<{ goalMet: boolean; current: boolean }>;

export const weeklyCounts = (
  sessions: readonly Readonly<{ date: string }>[],
  nWeeks: number,
  todayStr: string
): WeekCount[] => {
  const weeks = weekStarts(nWeeks, todayStr).map((start) => {
    return { start: start, n: 0 };
  });
  sessions.forEach((s) => {
    const ws = weekStartISO(s.date);
    for (const week of weeks) if (week.start === ws) week.n++;
  });
  return weeks;
};

// WHY: the current week never breaks the streak while it is unfinished, and adds to it once it meets
// the goal.
export const weekStreak = (weeks: readonly WeekGoal[]): number => {
  let streak = 0;
  for (const week of weeks.toReversed()) {
    if (week.goalMet) streak++;
    else if (!week.current) break;
  }
  return streak;
};
