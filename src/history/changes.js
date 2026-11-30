import { defaultState } from './sessions.js';

const REST_MIN = 30;
const REST_MAX = 300;
const REST_STEP = 15;

const withSettings = (state, settings) => ({ ...state, settings });
const withLevel = (state, slot, level) => ({
  ...state,
  levels: { ...state.levels, [slot]: level },
});

// WHY: a level picked by hand keeps the exercise's path.
export const pickLevel = (state, slot, idx) => {
  const cur = state.levels[slot];
  return cur ? withLevel(state, slot, { ...cur, idx }) : state;
};

// WHY: a new path starts at its first level, and picking the same path changes nothing.
export const pickPath = (state, slot, path) => {
  const cur = state.levels[slot];
  return cur && cur.path === path ? state : withLevel(state, slot, { path, idx: 0 });
};

export const toggleSetting = (state, key) =>
  withSettings(state, { ...state.settings, [key]: !state.settings[key] });

export const adjustRest = (state, key, steps) => {
  const next = state.settings[key] + REST_STEP * steps;
  return withSettings(state, {
    ...state.settings,
    [key]: Math.max(REST_MIN, Math.min(REST_MAX, next)),
  });
};

// WHY: an empty alternative goes back to the original warm-up item.
export const swapWarmup = (state, base, alt) => {
  const rest = { ...(state.settings.warmAlt || {}) };
  delete rest[base];
  if (alt) rest[base] = alt;
  return withSettings(state, { ...state.settings, warmAlt: rest });
};

export const deleteSession = (state, id) => ({
  ...state,
  sessions: state.sessions.filter((x) => x.id !== id),
});

// WHY: starting over keeps the equipment switches, since the equipment at home did not change.
export const startOver = (state) => {
  const fresh = defaultState();
  return withSettings(fresh, {
    ...fresh.settings,
    hasBar: state.settings.hasBar,
    hasDip: state.settings.hasDip,
  });
};
