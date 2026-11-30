type Tab = 'today' | 'progress' | 'settings';
type ProgTab = 'overview' | 'history';

// WHY: the store only carries the history. Every change to it is a rule of history/.
export type History = Readonly<Record<string, unknown>>;

interface Workout {
  readonly phase: string;
  readonly i: number;
  readonly side?: number;
  readonly warmI: number;
  readonly warmEnd?: number;
  readonly holdStart?: number;
  readonly pausedAt?: number;
}
interface WorkoutEvent {
  readonly type: string;
}
interface Summary {
  readonly entries: Readonly<Record<string, unknown>>;
  readonly promotions: readonly unknown[];
  readonly durationSec: number;
}
interface Finished extends Omit<Summary, 'entries'> {
  readonly session?: Pick<Summary, 'entries'> | null;
}

interface ConfirmButton {
  readonly label: string;
  readonly act: string;
  readonly cls?: string;
  readonly id?: string;
}
type Sheet =
  | {
      readonly kind: 'exercise';
      readonly slot: string;
      readonly ctx: 'home' | 'workout';
      readonly lvlId: string;
    }
  | { readonly kind: 'warm'; readonly id: string }
  | {
      readonly kind: 'confirm';
      readonly title: string;
      readonly text: string;
      readonly buttons: readonly ConfirmButton[];
    };

export interface AppState {
  readonly data: History;
  readonly tab: Tab;
  readonly progTab: ProgTab;
  readonly dayIdx: number;
  readonly sheet: Sheet | null;
  readonly workout: Workout | null;
  readonly summary: Summary | null;
  // WHY: counts the workout changes that need a redraw, so a timer tick that moves nothing on screen
  // does not redraw the workout.
  readonly workoutView: number;
}

export type Action =
  | { readonly type: 'historyChanged'; readonly data: History }
  | { readonly type: 'tab'; readonly tab: Tab }
  | { readonly type: 'progTab'; readonly progTab: ProgTab }
  | { readonly type: 'pickDay'; readonly dayIdx: number }
  | { readonly type: 'sheet'; readonly sheet: Sheet | null }
  | { readonly type: 'workoutStarted'; readonly workout: Workout }
  | {
      readonly type: 'workoutEvent';
      readonly event: WorkoutEvent;
      readonly now: number;
      readonly quiet: boolean;
    }
  | { readonly type: 'workoutClosed' };

interface Advanced {
  readonly workout: Workout;
  readonly sounds: readonly string[];
  readonly finished?: Finished | undefined;
}
// WHY: the workout and history modules are still plain JavaScript, so their rules come in typed here.
export interface Rules {
  readonly advance: (workout: Workout, event: WorkoutEvent, now: number) => Advanced;
  readonly applyFinish: (data: History, finished: Finished) => History;
}

interface Outcome {
  readonly sounds: readonly string[];
  readonly finished: Finished | null;
}
export interface Step extends Outcome {
  readonly state: AppState;
}

export const initialState = (data: History): AppState => ({
  data,
  tab: 'today',
  progTab: 'overview',
  dayIdx: 0,
  sheet: null,
  workout: null,
  summary: null,
  workoutView: 0,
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
  s: AppState,
  rules: Rules,
  event: WorkoutEvent,
  now: number,
  quiet: boolean
): Step => {
  if (!s.workout) return { state: s, sounds: [], finished: null };
  const r = rules.advance(s.workout, event, now);
  const moved = screenKey(r.workout) !== screenKey(s.workout);
  const f = r.finished;
  const redraw = !quiet || moved || !!f;
  const state: AppState = {
    ...s,
    workout: r.workout,
    workoutView: redraw ? s.workoutView + 1 : s.workoutView,
    ...(f && {
      data: rules.applyFinish(s.data, f),
      summary: {
        entries: f.session ? f.session.entries : {},
        promotions: f.promotions,
        durationSec: f.durationSec,
      },
    }),
  };
  return { state, sounds: r.sounds, finished: f ?? null };
};

// WHY: an action that changes nothing keeps the same state object, so no listener is called and
// useSyncExternalStore sees no change.
// WHY: an action that changes nothing keeps the same state object, so no listener runs and
// useSyncExternalStore sees no change.
const set = <K extends keyof AppState>(s: AppState, key: K, value: AppState[K]): AppState =>
  Object.is(s[key], value) ? s : { ...s, [key]: value };

const reduceState = (s: AppState, action: Exclude<Action, { type: 'workoutEvent' }>): AppState => {
  switch (action.type) {
    case 'historyChanged':
      return set(s, 'data', action.data);
    case 'tab':
      return set(s, 'tab', action.tab);
    case 'progTab':
      return set(s, 'progTab', action.progTab);
    case 'pickDay':
      return set(s, 'dayIdx', action.dayIdx);
    case 'sheet':
      return set(s, 'sheet', action.sheet);
    case 'workoutStarted':
      return { ...s, workout: action.workout, summary: null, workoutView: s.workoutView + 1 };
    case 'workoutClosed':
      return { ...s, workout: null, summary: null, workoutView: s.workoutView + 1 };
  }
};

// WHY: pure. A workout event delegates to the workout module's advance and hands back its sounds
// and the finished workout, which the shell plays and saves.
export const reduce = (s: AppState, action: Action, rules: Rules): Step =>
  action.type === 'workoutEvent'
    ? workoutStep(s, rules, action.event, action.now, action.quiet)
    : { state: reduceState(s, action), sounds: [], finished: null };

type Listener = (state: AppState, prev: AppState) => void;

export interface AppStore {
  readonly getState: () => AppState;
  readonly subscribe: (listener: Listener) => () => void;
  readonly dispatch: (action: Action) => Outcome;
}

export const createAppStore = (rules: Rules, initial: AppState): AppStore => {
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
