import { isSlot } from '../exercises/index.ts';
import type { Slot } from '../exercises/index.ts';
import { defaultState } from './sessions.ts';
import type { Settings, State } from './sessions.ts';

const REST_MIN = 30;
const REST_MAX = 300;
const REST_STEP = 15;

type Switch = 'hasBar' | 'hasDip' | 'hasRings' | 'hasAnchor';
type Rest = 'restMain' | 'restCore';

const withSettings = (state: Readonly<State>, settings: Settings): State => ({
  ...state,
  settings,
});
const withLevel = (state: Readonly<State>, slot: Slot, level: State['levels'][Slot]): State => ({
  ...state,
  levels: { ...state.levels, [slot]: level },
});

// WHY: a level picked by hand keeps the exercise's path. The slot comes from the page, so an
// unknown one changes nothing.
export const pickLevel = (state: Readonly<State>, slot: string, idx: number): Readonly<State> => {
  return isSlot(slot) ? withLevel(state, slot, { ...state.levels[slot], idx }) : state;
};

// WHY: a new path starts at its first level, and picking the same path changes nothing.
export const pickPath = (state: Readonly<State>, slot: Slot, path: string): Readonly<State> => {
  return state.levels[slot].path === path ? state : withLevel(state, slot, { path, idx: 0 });
};

export const toggleSetting = (state: Readonly<State>, key: Switch): State =>
  withSettings(state, { ...state.settings, [key]: !state.settings[key] });

export const adjustRest = (state: Readonly<State>, key: Rest, steps: number): State => {
  const next = state.settings[key] + REST_STEP * steps;
  return withSettings(state, {
    ...state.settings,
    [key]: Math.max(REST_MIN, Math.min(REST_MAX, next)),
  });
};

// WHY: an empty alternative goes back to the original warm-up item.
export const swapWarmup = (state: Readonly<State>, base: string, alt: string): State => {
  const rest = Object.fromEntries(
    Object.entries(state.settings.warmAlt ?? {}).filter(([k]) => k !== base)
  );
  if (alt) rest[base] = alt;
  return withSettings(state, { ...state.settings, warmAlt: rest });
};

export const deleteSession = (state: Readonly<State>, id: string): State => ({
  ...state,
  sessions: state.sessions.filter((x) => x.id !== id),
});

// WHY: starting over keeps the equipment switches, since the equipment at home did not change.
export const startOver = (state: Readonly<State>): State => {
  const fresh = defaultState();
  return withSettings(fresh, {
    ...fresh.settings,
    hasBar: state.settings.hasBar,
    hasDip: state.settings.hasDip,
    hasRings: state.settings.hasRings,
    hasAnchor: state.settings.hasAnchor,
  });
};
