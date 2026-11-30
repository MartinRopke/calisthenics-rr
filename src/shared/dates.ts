const pad2 = (n: number): string => {
  return n < 10 ? '0' + String(n) : String(n);
};
export const isoDate = (date?: Date): string => {
  const d = date ?? new Date();
  return String(d.getFullYear()) + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
};
export const utcIso = (d: Date): string => {
  return String(d.getUTCFullYear()) + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
};
// WHY: the screens show a date as day and month ("09/03").
export const shortDate = (s: string): string => {
  const [, m = '', day = ''] = s.split('-');
  return day + '/' + m;
};
export const parseISO = (s: string): Date => {
  const [y, m, day] = s.split('-').map(Number);
  return new Date(Date.UTC(y ?? NaN, (m ?? NaN) - 1, day ?? NaN));
};
export const dayDiff = (a: string, b: string): number => {
  return Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86400000);
};
// WHY: the week starts on Monday, so Monday is 0 and Sunday is 6.
export const weekday = (s: string): number => {
  return (parseISO(s).getUTCDay() + 6) % 7;
};
export const addDays = (s: string, n: number): string => {
  const d = parseISO(s);
  d.setUTCDate(d.getUTCDate() + n);
  return utcIso(d);
};
export const weekStartISO = (s: string): string => {
  return addDays(s, -weekday(s));
};
export const weekStarts = (nWeeks: number, todayStr: string): string[] => {
  const start = weekStartISO(todayStr);
  const out: string[] = [];
  for (let i = nWeeks - 1; i >= 0; i--) out.push(addDays(start, -7 * i));
  return out;
};
