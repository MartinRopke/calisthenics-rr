import { SLOTS } from '../exercises/index.ts';
import { warmupItems } from '../programs/index.ts';
import { changeLevelEvent, hasLoggedSets, isOver, isTicking, start } from '../workout/index.ts';
import type { Workout, WorkoutEvent } from '../workout/index.ts';
import type { WorkoutShell } from '../workout/ui.ts';
import {
  causedLevelUp,
  deleteSession,
  pickLevel,
  pickPath,
  shownWarmupItem,
  startOver,
  swapWarmup,
} from '../history/index.ts';
import type { ProgressShell, TodayShell } from '../history/ui.ts';
import { en, isoDate } from '../shared/index.ts';
import type { SoundName } from '../shared/index.ts';
import type { SettingsShell } from './Settings.tsx';
import type { SheetShell } from './Sheets.tsx';
import type { AppStore, Ask, History, Tab } from './store.ts';

// WHY: the parts of the browser the shell drives, so tests pass stand ins: where the history and
// the draft are kept, the speaker, the clock and the page scroll.
export interface ShellDeps {
  readonly store: AppStore;
  readonly history: {
    readonly save: (data: History) => Promise<void>;
    readonly saveDraft: (workout: Workout | null) => void;
    readonly clearDraft: () => void;
    readonly loadDraft: () => Workout | null;
  };
  readonly sounds: {
    readonly play: (name: SoundName) => void;
    readonly wake: () => unknown;
    readonly state: () => string | null;
  };
  readonly now: () => number;
  readonly scrollToTop: () => void;
}

// WHY: what each screen asks of the shell, plus what the entry point and the browser hooks call:
// looking for a draft on start, hiding a toast, a timer tick, the page showing again, another tab
// changing the storage and a tap.
export interface Shells {
  readonly pickTab: (tab: Tab) => void;
  readonly today: TodayShell;
  readonly progress: ProgressShell;
  readonly settings: SettingsShell;
  readonly sheet: SheetShell;
  readonly workout: WorkoutShell;
  readonly hideToast: (id: number) => void;
  readonly checkDraft: () => void;
  readonly tick: () => void;
  readonly visible: () => void;
  readonly storageChanged: () => void;
  readonly tapped: () => void;
}

// WHY: what every part of the shell shares: the store, the browser parts, and the steps they all
// take (saving a change, a toast, a sheet, the draft, a workout event).
interface Core {
  readonly deps: ShellDeps;
  readonly state: AppStore['getState'];
  readonly dispatch: AppStore['dispatch'];
  readonly change: (fn: (data: History) => History) => History;
  readonly toast: (text: string) => void;
  readonly closeSheet: () => void;
  readonly ask: (question: Ask) => void;
  readonly saveDraft: () => void;
  readonly clearDraft: () => void;
  readonly checkDraft: () => void;
  readonly send: (event: WorkoutEvent, quiet?: boolean) => void;
  readonly tick: () => void;
  readonly closeWorkout: () => void;
}

const createCore = (deps: ShellDeps): Core => {
  const { store, history, sounds, now } = deps;
  const state = store.getState;
  const dispatch = store.dispatch;
  const closeSheet = () => {
    dispatch({ type: 'sheet', sheet: null });
  };
  const saveDraft = () => {
    history.saveDraft(state().workout);
    dispatch({ type: 'draftChanged', hasDraft: true });
  };
  const clearDraft = () => {
    history.clearDraft();
    dispatch({ type: 'draftChanged', hasDraft: false });
  };
  // WHY: a quiet event (the timer tick) saves the draft only when the screen moved or a sound
  // played. The sounds play right here, in the same call as the tap that caused them (ADR 0021).
  const send = (event: WorkoutEvent, quiet = false) => {
    const before = state().workoutView;
    const result = dispatch({ type: 'workoutEvent', event, now: now(), quiet });
    result.sounds.forEach(sounds.play);
    if (result.finished) {
      if (result.finished.session) void history.save(state().data);
      clearDraft();
      return;
    }
    if (state().workoutView !== before || result.sounds.length) saveDraft();
  };
  return {
    deps,
    state,
    dispatch,
    change: (fn) => {
      const before = state().data;
      dispatch({ type: 'historyChanged', data: fn(before) });
      if (state().data !== before) void history.save(state().data);
      return state().data;
    },
    toast: (text) => {
      dispatch({ type: 'toast', text });
    },
    closeSheet,
    ask: (question) => {
      dispatch({ type: 'sheet', sheet: { kind: 'confirm', ask: question } });
    },
    saveDraft,
    clearDraft,
    // WHY: a draft also goes away on its own when it grows too old or another browser tab clears
    // it, so the shell checks again whenever Today may come into view.
    checkDraft: () => {
      dispatch({ type: 'draftChanged', hasDraft: Boolean(history.loadDraft()) });
    },
    send,
    tick: () => {
      const w = state().workout;
      if (!w || !isTicking(w)) return;
      // WHY: the browser may suspend the audio mid-workout, so it is woken on each tick and no
      // beep is lost.
      const audio = sounds.state();
      if (audio && audio !== 'running') sounds.wake();
      send({ type: 'tick' }, true);
    },
    closeWorkout: () => {
      closeSheet();
      dispatch({ type: 'workoutClosed' });
    },
  };
};

const todayShell = (core: Core): TodayShell => {
  const { state, dispatch, send, saveDraft, checkDraft } = core;
  const { history, sounds, now } = core.deps;
  return {
    start: () => {
      dispatch({ type: 'workoutStarted', workout: start(state().data, now()), now: now() });
      sounds.wake();
      saveDraft();
    },
    resume: () => {
      const draft = history.loadDraft();
      if (!draft) {
        checkDraft();
        return;
      }
      dispatch({ type: 'workoutStarted', workout: draft, now: now() });
      sounds.wake();
      // WHY: a rest that ran out while the app was away moves on at once.
      send({ type: 'tick' }, true);
    },
    discardDraft: core.clearDraft,
    pickDay: (dayIdx) => {
      dispatch({ type: 'pickDay', dayIdx });
    },
    openExercise: (slot, levelId) => {
      dispatch({
        type: 'sheet',
        sheet: { kind: 'exercise', slot, ctx: 'home', lvlId: levelId ?? '' },
      });
    },
    openWarmup: (id) => {
      const { data, dayIdx } = state();
      const item = shownWarmupItem(data, isoDate(new Date(now())), dayIdx, id);
      if (item) dispatch({ type: 'sheet', sheet: { kind: 'warm', item } });
    },
  };
};

const workoutShell = (core: Core): WorkoutShell => {
  const { state, dispatch, send } = core;
  return {
    // WHY: a button of the workout is a user gesture, the moment the browser lets the sound wake.
    // A key press fires no tap, so this catches a timer started from the keyboard.
    send: (event) => {
      core.deps.sounds.wake();
      send(event);
    },
    askLeave: () => {
      const w = state().workout;
      core.ask({ kind: 'leaveWorkout', logged: w ? hasLoggedSets(w) : false });
    },
    openExercise: (slot) => {
      dispatch({ type: 'sheet', sheet: { kind: 'exercise', slot, ctx: 'workout', lvlId: '' } });
    },
    skipExercise: (slot) => {
      send({ type: 'skip' });
      const w = state().workout;
      if (w && !isOver(w)) core.toast(en.workout.skipped(SLOTS[slot].label));
    },
    swapWarmup: (base, alt) => {
      const data = core.change((d) => swapWarmup(d, base, alt));
      send({ type: 'warmSwap', warmup: warmupItems(data) });
    },
    close: core.closeWorkout,
  };
};

const progressShell = (core: Core): ProgressShell => ({
  pickSection: (progTab) => {
    core.dispatch({ type: 'progTab', progTab });
    core.deps.scrollToTop();
  },
  askDeleteSession: (id) => {
    core.ask({ kind: 'deleteSession', id, keptLevelUps: causedLevelUp(core.state().data, id) });
  },
});

const settingsShell = (core: Core): SettingsShell => {
  const { sounds } = core.deps;
  return {
    change: core.change,
    toast: core.toast,
    testSound: () => {
      sounds.wake();
      sounds.play('chime');
      return sounds.state();
    },
    askStartOver: () => {
      core.ask({ kind: 'startOver' });
    },
  };
};

// WHY: what the sheets ask, and the answers of each confirmation.
const sheetShell = (core: Core): SheetShell => {
  const { state, change, closeSheet, toast, send } = core;
  return {
    // WHY: a level picked on the sheet of a workout in progress reaches that workout too, with
    // the targets the history now prescribes for it.
    pickLevel: (slot, idx) => {
      const changed = change((d) => pickLevel(d, slot, idx));
      const { sheet, workout } = state();
      if (workout && sheet?.kind === 'exercise' && sheet.ctx === 'workout')
        send(changeLevelEvent(changed, slot, idx));
    },
    pickPath: (slot, path) => {
      change((d) => pickPath(d, slot, path));
    },
    close: closeSheet,
    startOver: () => {
      change(startOver);
      closeSheet();
      toast(en.settings.startOver.done);
    },
    deleteSession: (id) => {
      change((d) => deleteSession(d, id));
      closeSheet();
      toast(en.progress.delete.done);
    },
    finishWorkout: () => {
      closeSheet();
      send({ type: 'finish' });
    },
    leaveWorkout: () => {
      core.saveDraft();
      core.closeWorkout();
    },
    discardWorkout: () => {
      core.clearDraft();
      core.closeWorkout();
    },
  };
};

// WHY: the imperative shell (ADR 0018): every rule comes from a module, and this applies it to the
// store, saves the history and the draft, and plays the sounds the workout returns. Each screen
// gets its own part, built over one shared core.
// WHY: toasts read the English dictionary directly. With profiles they must take the dictionary
// of the profile's language.
export const createShell = (deps: ShellDeps): Shells => {
  const core = createCore(deps);
  const { state, dispatch, checkDraft, tick } = core;
  const { sounds } = deps;
  return {
    pickTab: (tab) => {
      if (tab === 'today') checkDraft();
      dispatch({ type: 'tab', tab });
      deps.scrollToTop();
    },
    today: todayShell(core),
    progress: progressShell(core),
    settings: settingsShell(core),
    sheet: sheetShell(core),
    workout: workoutShell(core),
    checkDraft,
    hideToast: (id) => {
      dispatch({ type: 'toastHidden', id });
    },
    tick,
    visible: () => {
      if (state().workout) {
        sounds.wake();
        tick();
      } else checkDraft();
    },
    storageChanged: () => {
      if (!state().workout) checkDraft();
    },
    tapped: () => {
      // WHY: iOS only lets a tap bring the sound back after the screen locked, so every tap
      // during a workout checks it.
      if (state().workout) sounds.wake();
    },
  };
};
