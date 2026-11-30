import { addDays, dayDiff, weekday, weekStartISO, weekStarts } from '../shared/index.ts';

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
export type Hint = Readonly<{ kind: 'done' | 'rest' | 'go' | 'off'; text: string }>;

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
  if (gap === 0) return { kind: 'done', text: 'You already trained today.' };
  if (gap === 1)
    return {
      kind: 'rest',
      text: 'You trained yesterday. The guide asks for at least one day between workouts.',
    };
  if (isTrainingDay(todayStr)) return { kind: 'go', text: 'Today is a full routine day.' };
  return {
    kind: 'off',
    text: 'Today is a skill, mobility or rest day. You can still train if you want.',
  };
};
