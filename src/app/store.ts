import type { Slot } from '../exercises/index.ts';
import { advance } from '../workout/index.ts';
import type { Advanced, Finished, Summary, Workout, WorkoutEvent } from '../workout/index.ts';
import { applyFinish } from '../history/index.ts';
import type { State, SyncStatus } from '../history/index.ts';
import type { ProgressSection } from '../history/ui.ts';
import type { SoundName } from '../shared/index.ts';

export type Tab = 'today' | 'progress' | 'settings';

// WHY: the store only carries the history. Every change to it is a rule of history/.
export type History = Readonly<State>;

// WHY: what a confirmation sheet asks. The sheet takes its texts from the dictionary and runs the
// answer through the shell.
export type Ask =
  | { readonly kind: 'startOver' }
  | { readonly kind: 'deleteSession'; readonly id: string; readonly keptLevelUps: boolean }
  | { readonly kind: 'leaveWorkout'; readonly logged: boolean };
export type OpenSheet =
  | {
      readonly kind: 'exercise';
      readonly slot: Slot;
      readonly ctx: 'home' | 'workout';
      readonly lvlId: string;
    }
  // WHY: the day the warm-up item was opened on, by the shell's clock, picks the day it belongs to.
  | { readonly kind: 'warm'; readonly id: string; readonly today: string }
  | { readonly kind: 'confirm'; readonly ask: Ask };

export interface AppState {
  readonly data: History;
  readonly sync: SyncStatus;
  readonly tab: Tab;
  readonly progTab: ProgressSection;
  readonly dayIdx: number;
  // WHY: a workout left to continue later is saved outside the store, so the shell reports whether
  // one is waiting and the Today screen offers to resume it.
  readonly hasDraft: boolean;
  readonly sheet: OpenSheet | null;
  readonly workout: Workout | null;
  readonly summary: Summary | null;
  // WHY: the time of the last workout event, which the timers on the workout screen count from.
  readonly lastEventAt: number;
  // WHY: counts the workout changes that move its screen, so a timer tick that moves nothing is not
  // saved as a draft again.
  readonly workoutView: number;
  // WHY: the id tells apart two toasts with the same text, so each one stays its full time.
  readonly toast: { readonly text: string; readonly id: number } | null;
}

export type Action =
  | { readonly type: 'historyChanged'; readonly data: History }
  | { readonly type: 'syncChanged'; readonly sync: SyncStatus }
  | { readonly type: 'tab'; readonly tab: Tab }
  | { readonly type: 'progTab'; readonly progTab: ProgressSection }
  | { readonly type: 'pickDay'; readonly dayIdx: number }
  | { readonly type: 'draftChanged'; readonly hasDraft: boolean }
  | { readonly type: 'sheet'; readonly sheet: OpenSheet | null }
  | { readonly type: 'toast'; readonly text: string }
  | { readonly type: 'toastHidden'; readonly id: number }
  | { readonly type: 'workoutStarted'; readonly workout: Workout; readonly now: number }
  | {
      readonly type: 'workoutEvent';
      readonly event: WorkoutEvent;
      readonly now: number;
      readonly quiet: boolean;
    }
  | { readonly type: 'workoutClosed' };

// WHY: the rules come from the workout and history modules. Tests may pass stand-ins to isolate
// how the store reacts to one change of the workout.
export interface Rules {
  readonly advance: (workout: Workout, event: WorkoutEvent, now: number) => Advanced;
  readonly applyFinish: (data: History, finished: Finished) => History;
}
const RULES: Rules = { advance, applyFinish };

interface Outcome {
  readonly sounds: readonly SoundName[];
  readonly finished: Finished | null;
}
export interface Step extends Outcome {
  readonly state: AppState;
}

export const initialState = (data: History): AppState => ({
  data,
  sync: 'loading',
  tab: 'today',
  progTab: 'overview',
  dayIdx: 0,
  hasDraft: false,
  sheet: null,
  workout: null,
  summary: null,
  lastEventAt: 0,
  workoutView: 0,
  toast: null,
});

const screenKey = (w: Workout): string =>
  JSON.stringify([
    w.phase,
    w.i,
    w.side,
    w.warmI,
    Boolean(w.warmEnd),
    Boolean(w.holdStart),
    Boolean(w.pausedAt),
  ]);

const workoutStep = (
  state: AppState,
  rules: Rules,
  event: WorkoutEvent,
  now: number,
  quiet: boolean
): Step => {
  if (!state.workout) return { state, sounds: [], finished: null };
  const advanced = rules.advance(state.workout, event, now);
  const moved = screenKey(advanced.workout) !== screenKey(state.workout);
  const finished = advanced.finished;
  const redraw = !quiet || moved || !!finished;
  const next: AppState = {
    ...state,
    workout: advanced.workout,
    lastEventAt: now,
    workoutView: redraw ? state.workoutView + 1 : state.workoutView,
    ...(finished && {
      data: rules.applyFinish(state.data, finished),
      summary: {
        entries: finished.session ? finished.session.entries : {},
        promotions: finished.promotions,
        durationSec: finished.durationSec,
      },
    }),
  };
  return { state: next, sounds: advanced.sounds, finished: finished ?? null };
};

// WHY: an action that changes nothing keeps the same state object, so no listener runs and
// useSyncExternalStore sees no change.
const set = <K extends keyof AppState>(state: AppState, key: K, value: AppState[K]): AppState =>
  Object.is(state[key], value) ? state : { ...state, [key]: value };

const reduceState = (
  state: AppState,
  action: Exclude<Action, { type: 'workoutEvent' }>
): AppState => {
  switch (action.type) {
    case 'historyChanged':
      return set(state, 'data', action.data);
    case 'syncChanged':
      return set(state, 'sync', action.sync);
    case 'tab':
      return set(state, 'tab', action.tab);
    case 'progTab':
      return set(state, 'progTab', action.progTab);
    case 'pickDay':
      return set(state, 'dayIdx', action.dayIdx);
    case 'draftChanged':
      return set(state, 'hasDraft', action.hasDraft);
    case 'sheet':
      return set(state, 'sheet', action.sheet);
    case 'toast':
      return { ...state, toast: { text: action.text, id: (state.toast?.id ?? 0) + 1 } };
    case 'toastHidden':
      return state.toast?.id === action.id ? { ...state, toast: null } : state;
    case 'workoutStarted':
      return {
        ...state,
        workout: action.workout,
        summary: null,
        lastEventAt: action.now,
        workoutView: state.workoutView + 1,
      };
    case 'workoutClosed':
      return { ...state, workout: null, summary: null, workoutView: state.workoutView + 1 };
  }
};

// WHY: pure. A workout event delegates to the workout module's advance and hands back its sounds
// and the finished workout, which the shell plays and saves.
export const reduce = (state: AppState, action: Action, rules: Rules = RULES): Step =>
  action.type === 'workoutEvent'
    ? workoutStep(state, rules, action.event, action.now, action.quiet)
    : { state: reduceState(state, action), sounds: [], finished: null };

type Listener = (state: AppState, prev: AppState) => void;

export interface AppStore {
  readonly getState: () => AppState;
  readonly subscribe: (listener: Listener) => () => void;
  readonly dispatch: (action: Action) => Outcome;
}

export const createAppStore = (initial: AppState, rules: Rules = RULES): AppStore => {
  let state = initial;
  const listeners = new Set<Listener>();
  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispatch: (action) => {
      const prev = state;
      const step = reduce(state, action, rules);
      state = step.state;
      if (state !== prev)
        listeners.forEach((l) => {
          l(state, prev);
        });
      return { sounds: step.sounds, finished: step.finished };
    },
  };
};
