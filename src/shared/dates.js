const pad2 = (n) => {
  return n < 10 ? '0' + n : '' + n;
};
export const isoDate = (date) => {
  const d = date || new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
};
export const utcIso = (d) => {
  return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
};
export const parseISO = (s) => {
  const p = s.split('-');
  return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
};
export const dayDiff = (a, b) => {
  return Math.round((parseISO(a) - parseISO(b)) / 86400000);
};
export const weekStartISO = (s) => {
  const d = parseISO(s);
  const dow = (d.getUTCDay() + 6) % 7; // WHY: shifts the week so Monday is 0.
  d.setUTCDate(d.getUTCDate() - dow);
  return utcIso(d);
};
export const weekStarts = (nWeeks, todayStr) => {
  const start = weekStartISO(todayStr);
  const out = [];
  for (let i = nWeeks - 1; i >= 0; i--) {
    const d = parseISO(start);
    d.setUTCDate(d.getUTCDate() - 7 * i);
    out.push(utcIso(d));
  }
  return out;
};
