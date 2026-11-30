import { LADDERS } from '../exercises/index.js';
import { START_LEVELS } from '../programs/index.js';

export const defaultState = () => {
  const levels = {};
  Object.keys(LADDERS).forEach((slot) => {
    levels[slot] = { path: LADDERS[slot].defaultPath, idx: START_LEVELS[slot] || 0 };
  });
  return {
    v: 1,
    settings: { hasBar: false, hasDip: false, restMain: 90, restCore: 60 },
    levels: levels,
    sessions: [],
  };
};

export const sortSessions = (sessions) => {
  return sessions.sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1
  );
};

// WHY: only the promoted exercises take the result's level, so a level changed after the workout
// started is kept.
export const applyFinish = (state, result) => {
  const sessions = result.session
    ? state.sessions.concat([result.session])
    : state.sessions.slice();
  const levels = { ...state.levels };
  for (const p of result.promotions || []) levels[p.slot] = result.levels[p.slot];
  return { ...state, levels, sessions: sortSessions(sessions) };
};

export const seriesFor = (state, slot) => {
  const out = [];
  state.sessions.forEach((s) => {
    const e = s.entries && s.entries[slot];
    if (!e || !e.sets || !e.sets.length) return;
    let tot = 0;
    e.sets.forEach((x) => {
      tot += x;
    });
    out.push({
      date: s.date,
      total: tot,
      sets: e.sets,
      name: e.name,
      kind: e.kind,
      promoted: !!e.promotedTo,
      promotedTo: e.promotedTo || '',
    });
  });
  return out;
};

export const sessionSummaryText = (entry) => {
  const unit = entry.kind === 'hold' ? ' s' : '';
  return entry.sets.join(' · ') + unit;
};
