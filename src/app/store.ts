export type Tab = 'today' | 'progress' | 'settings';
export type ProgTab = 'overview' | 'history';

export interface Settings {
  readonly hasBar: boolean;
  readonly hasDip: boolean;
  readonly restMain: number;
  readonly restCore: number;
  readonly warmAlt?: Readonly<Record<string, string>>;
}
export interface LevelChoice {
  readonly path: string;
  readonly idx: number;
}
export interface Session {
  readonly id: string;
}
export interface History {
  readonly settings: Settings;
  readonly levels: Readonly<Record<string, LevelChoice>>;
  readonly sessions: readonly Session[];
}

export interface Workout {
  readonly phase: string;
  readonly i: number;
  readonly side?: number;
  readonly warmI: number;
  readonly warmEnd?: number;
  readonly holdStart?: number;
  readonly pausedAt?: number;
}
export interface WorkoutEvent {
  readonly type: string;
}
export interface Finished {
  readonly session?: { readonly entries: Readonly<Record<string, unknown>> } | null;
  readonly promotions: readonly unknown[];
  readonly durationSec: number;
}
export interface Summary {
  readonly entries: Readonly<Record<string, unknown>>;
  readonly promotions: readonly unknown[];
  readonly durationSec: number;
}

export interface ConfirmButton {
  readonly label: string;
  readonly act: string;
  readonly cls?: string;
  readonly id?: string;
}
export type Sheet =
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

export type SettingSwitch = 'hasBar' | 'hasDip';
export type RestSetting = 'restMain' | 'restCore';

export type Action =
  | { readonly type: 'data'; readonly data: History }
  | { readonly type: 'reset'; readonly fresh: History }
  | { readonly type: 'tab'; readonly tab: Tab }
  | { readonly type: 'progTab'; readonly progTab: ProgTab }
  | { readonly type: 'pickDay'; readonly dayIdx: number }
  | { readonly type: 'sheet'; readonly sheet: Sheet | null }
  | { readonly type: 'setLevel'; readonly slot: string; readonly idx: number }
  | { readonly type: 'setPath'; readonly slot: string; readonly path: string }
  | { readonly type: 'toggle'; readonly key: SettingSwitch }
  | { readonly type: 'adjustRest'; readonly key: RestSetting; readonly d: number }
  | { readonly type: 'warmSwap'; readonly base: string; readonly alt: string }
  | { readonly type: 'deleteSession'; readonly id: string }
  | { readonly type: 'workoutStarted'; readonly workout: Workout }
  | {
      readonly type: 'workoutEvent';
      readonly event: WorkoutEvent;
      readonly now: number;
      readonly quiet: boolean;
    }
  | { readonly type: 'workoutClosed' };

export interface Advanced {
  readonly workout: Workout;
  readonly sounds: readonly string[];
  readonly finished?: Finished | undefined;
}
// WHY: the workout and history modules are still plain JavaScript, so their rules come in typed here.
export interface Rules {
  readonly advance: (workout: Workout, event: WorkoutEvent, now: number) => Advanced;
  readonly applyFinish: (data: History, finished: Finished) => History;
}

export interface Outcome {
  readonly sounds: readonly string[];
  readonly finished: Finished | null;
}
export interface Step extends Outcome {
  readonly state: AppState;
}

const REST_MIN = 30;
const REST_MAX = 300;
const REST_STEP = 15;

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

const withSettings = (s: AppState, settings: Settings): AppState => ({
  ...s,
  data: { ...s.data, settings },
});

const withLevel = (s: AppState, slot: string, level: LevelChoice): AppState => ({
  ...s,
  data: { ...s.data, levels: { ...s.data.levels, [slot]: level } },
});

const swapWarm = (settings: Settings, base: string, alt: string): Settings => {
  const rest = Object.fromEntries(
    Object.entries(settings.warmAlt ?? {}).filter(([k]) => k !== base)
  );
  return { ...settings, warmAlt: alt ? { ...rest, [base]: alt } : rest };
};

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

const reduceState = (s: AppState, action: Exclude<Action, { type: 'workoutEvent' }>): AppState => {
  switch (action.type) {
    case 'data':
      return { ...s, data: action.data };
    case 'reset':
      return {
        ...s,
        data: {
          ...action.fresh,
          settings: {
            ...action.fresh.settings,
            hasBar: s.data.settings.hasBar,
            hasDip: s.data.settings.hasDip,
          },
        },
      };
    case 'tab':
      return { ...s, tab: action.tab };
    case 'progTab':
      return { ...s, progTab: action.progTab };
    case 'pickDay':
      return { ...s, dayIdx: action.dayIdx };
    case 'sheet':
      return { ...s, sheet: action.sheet };
    case 'setLevel': {
      const cur = s.data.levels[action.slot];
      return cur ? withLevel(s, action.slot, { ...cur, idx: action.idx }) : s;
    }
    case 'setPath': {
      const cur = s.data.levels[action.slot];
      if (cur?.path === action.path) return s;
      return withLevel(s, action.slot, { path: action.path, idx: 0 });
    }
    case 'toggle':
      return withSettings(s, {
        ...s.data.settings,
        [action.key]: !s.data.settings[action.key],
      });
    case 'adjustRest': {
      const next = s.data.settings[action.key] + REST_STEP * action.d;
      return withSettings(s, {
        ...s.data.settings,
        [action.key]: Math.max(REST_MIN, Math.min(REST_MAX, next)),
      });
    }
    case 'warmSwap':
      return withSettings(s, swapWarm(s.data.settings, action.base, action.alt));
    case 'deleteSession':
      return {
        ...s,
        data: { ...s.data, sessions: s.data.sessions.filter((x) => x.id !== action.id) },
      };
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

export type Listener = (state: AppState, prev: AppState) => void;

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
