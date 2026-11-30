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
export const parseISO = (s: string): Date => {
  const [y, m, day] = s.split('-').map(Number);
  return new Date(Date.UTC(y ?? NaN, (m ?? NaN) - 1, day ?? NaN));
};
export const dayDiff = (a: string, b: string): number => {
  return Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86400000);
};
export const weekStartISO = (s: string): string => {
  const d = parseISO(s);
  const dow = (d.getUTCDay() + 6) % 7; // WHY: shifts the week so Monday is 0.
  d.setUTCDate(d.getUTCDate() - dow);
  return utcIso(d);
};
export const weekStarts = (nWeeks: number, todayStr: string): string[] => {
  const start = weekStartISO(todayStr);
  const out: string[] = [];
  for (let i = nWeeks - 1; i >= 0; i--) {
    const d = parseISO(start);
    d.setUTCDate(d.getUTCDate() - 7 * i);
    out.push(utcIso(d));
  }
  return out;
};
