import { addDays, dayDiff, weekday, weekStartISO, weekStarts } from '../shared/index.ts';
import { WEEK_GOAL } from './rr.ts';

const TRAINING_WEEKDAYS: readonly number[] = [0, 2, 4];

// WHY: the RR trains the full body on Monday, Wednesday and Friday.
export const isTrainingDay = (date: string): boolean => TRAINING_WEEKDAYS.includes(weekday(date));

type Dated = Readonly<{ date: string }>;
export type CalendarDay = Readonly<{
  date: string;
  trained: boolean;
  state: 'past' | 'today' | 'future';
}>;
export type CalendarWeek = Readonly<{
  start: string;
  days: readonly CalendarDay[];
  n: number;
  goalMet: boolean;
  current: boolean;
}>;
// WHY: the screen words each kind of hint from the dictionary.
export type Hint = 'done' | 'rest' | 'go' | 'off';

// WHY: the weekly goal is met at WEEK_GOAL workouts, and more in a week leave nothing missing.
export const weekGoalLeft = (count: number): number => Math.max(0, WEEK_GOAL - count);

export const weekCalendar = (
  sessions: readonly Dated[],
  nWeeks: number,
  todayStr: string,
  goal: number
): readonly CalendarWeek[] => {
  const trained = new Set(sessions.map((s) => s.date));
  const thisWeek: string = weekStartISO(todayStr);
  const starts: string[] = weekStarts(nWeeks, todayStr);
  return starts.map((start) => {
    const days: CalendarDay[] = [];
    for (let i = 0; i < 7; i++) {
      const date: string = addDays(start, i);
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

export const scheduleHint = (sessions: readonly Dated[], todayStr: string): Hint => {
  let last: string | null = null;
  for (const s of sessions) {
    if (!last || s.date > last) last = s.date;
  }
  const gap: number | null = last ? dayDiff(todayStr, last) : null;
  if (gap === 0) return 'done';
  if (gap === 1) return 'rest';
  return isTrainingDay(todayStr) ? 'go' : 'off';
};
