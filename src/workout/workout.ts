// WHY: a workout carries everything it needs, so it never reads the live state again (ADR 0012).
// Times are absolute clock times in ms (restEnd, warmEnd, holdStart), so a locked screen loses nothing.
import { isoDate } from '../shared/index.ts';
import type { SoundName } from '../shared/index.ts';
import type { Slot } from '../exercises/index.ts';
import { prescribe, setResult } from '../progression/index.ts';
import type { ProgressState } from '../progression/index.ts';
import { SLOT_ORDER, isActive, restSeconds, buildSteps, warmupItems } from '../programs/index.ts';
import type { ProgramState } from '../programs/index.ts';
import { finishWorkout } from './finish.ts';
import { clockOf, curStep, loggedOf, nextIndex, stepAt, target, warmGoal } from './lookups.ts';
import type { Advanced, Finished, Logged, Workout, WorkoutEvent } from './types.ts';

export const WORKOUT_VERSION = 2;
export const SIDE_SWITCH_SECS = 15;

const COUNTDOWN_SECS = 3;
// WHY: a timed warm-up item, like lying down for the Deadbugs, needs time to get into position.
const WARM_GET_READY_SECS = 10;
const REST_ADD_SECS = 15;

type Out = { sounds: SoundName[]; finished: Finished | undefined };
export const start = (state: ProgramState & ProgressState, now: number): Workout => {
  const logged: Partial<Record<Slot, Logged>> = {};
  for (const slot of SLOT_ORDER.filter((s) => isActive(state, s))) {
    const p = prescribe(state, slot);
    logged[slot] = {
      levelId: p.level.id,
      level: p.level,
      sets: [],
      targets: p.targets,
      rest: restSeconds(state, slot),
    };
  }
  return {
    v: WORKOUT_VERSION,
    startedAt: now,
    phase: 'warmup',
    warmup: warmupItems(state),
    warmed: {},
    warmI: 0,
    warmEnd: 0,
    warmTotal: 0,
    steps: buildSteps(state),
    i: 0,
    levels: structuredClone(state.levels),
    logged,
    skipped: [],
    value: null,
    side: 0,
    right: null,
    restEnd: 0,
    restTotal: 0,
    holdStart: null,
    holdTotal: 0,
    pausedAt: null,
    cue: null,
    hasRings: state.settings.hasRings,
    hasAnchor: state.settings.hasAnchor,
  };
};

// WHY: these helpers change w in place, which is safe because w is always a private copy.

const cue = (w: Workout, out: Out, key: string, n: number) => {
  if (w.cue === key) return;
  w.cue = key;
  out.sounds.push(n > 0 ? 'tick' : 'go');
};

const setDefault = (w: Workout) => {
  w.value = target(w);
  w.holdStart = null;
  w.side = 0;
  w.right = null;
};

// WHY: the lead is 0 when the rest just counted 3, 2, 1, so the count is not played twice.
const autoStartHold = (w: Workout, now: number, lead: number) => {
  w.holdTotal = Math.max(1, w.value ?? 0);
  w.holdStart = now + lead * 1000;
  w.cue = lead ? null : 'h' + String(w.i) + ':go';
};

const goSet = (w: Workout, now: number, idx: number, lead = COUNTDOWN_SECS) => {
  w.pausedAt = null;
  w.i = idx;
  w.phase = 'set';
  setDefault(w);
  if (loggedOf(w, curStep(w).slot).level.kind === 'hold') autoStartHold(w, now, lead);
};

const finish = (w: Workout, out: Out, now: number) => {
  const dur = Math.round((now - w.startedAt) / 1000);
  const warmDone = Object.keys(w.warmed).filter((k) => w.warmed[k]).length;
  const r = finishWorkout(
    { levels: w.levels },
    {
      startedAt: w.startedAt,
      logged: w.logged,
      warmDone,
      hasRings: w.hasRings ?? false,
      hasAnchor: w.hasAnchor ?? false,
    },
    isoDate(new Date(now)),
    dur
  );
  w.phase = 'summary';
  w.pausedAt = null;
  w.restEnd = 0;
  w.warmEnd = 0;
  w.holdStart = null;
  out.finished = { ...r, durationSec: dur };
};

const goNextSet = (w: Workout, out: Out, now: number, lead?: number) => {
  const n = nextIndex(w, w.i + 1);
  if (n >= 0) goSet(w, now, n, lead);
  else finish(w, out, now);
};

const begin = (w: Workout, out: Out, now: number) => {
  const n = nextIndex(w, 0);
  if (n < 0) finish(w, out, now);
  else goSet(w, now, n);
};

const logSet = (w: Workout, out: Out, now: number, value: number) => {
  w.pausedAt = null;
  const st = curStep(w),
    L = loggedOf(w, st.slot);
  L.sets[st.set - 1] = value;
  if (nextIndex(w, w.i + 1) < 0) {
    finish(w, out, now);
    return;
  }
  w.phase = 'rest';
  w.restTotal = L.rest;
  w.restEnd = now + L.rest * 1000;
  w.holdStart = null;
};

const log = (w: Workout, out: Out, now: number, hit: boolean) => {
  const lvl = loggedOf(w, curStep(w).slot).level;
  let value = setResult(lvl, target(w), hit);
  w.value = value;
  out.sounds.push('chime');
  // WHY: a hold per side times each side and gives the switch time between them. In reps, one
  // tap answers for both sides, since one side plus the other count as one set.
  if (lvl.perSide && lvl.kind === 'hold') {
    if (!w.side) {
      w.right = value;
      w.side = 1;
      w.value = target(w);
      autoStartHold(w, now, SIDE_SWITCH_SECS);
      return;
    }
    value = Math.min(w.right ?? value, value);
    w.value = value;
  }
  logSet(w, out, now, value);
};

const back = (w: Workout) => {
  w.pausedAt = null;
  const from = w.phase === 'rest' ? w.i : w.i - 1;
  let p = -1;
  for (let k = from; k >= 0; k--)
    if (!w.skipped.includes(stepAt(w, k).slot)) {
      p = k;
      break;
    }
  if (p < 0) {
    w.phase = 'warmup';
    w.warmI = Math.max(0, w.warmup.length - 1);
    w.warmEnd = 0;
    w.holdStart = null;
    return;
  }
  const ps = stepAt(w, p),
    L = loggedOf(w, ps.slot),
    prev = L.sets[ps.set - 1];
  L.sets.length = Math.min(L.sets.length, ps.set - 1);
  w.i = p;
  w.phase = 'set';
  setDefault(w);
  w.value = prev ?? w.value;
};

const startWarmTimer = (w: Workout, now: number, secs: number) => {
  w.warmEnd = now + (secs + WARM_GET_READY_SECS + COUNTDOWN_SECS) * 1000;
  w.warmTotal = secs;
  w.cue = null;
};

const warmGo = (w: Workout, out: Out, now: number, d: number) => {
  w.pausedAt = null;
  const i = w.warmI + d;
  w.warmEnd = 0;
  if (i >= w.warmup.length) {
    begin(w, out, now);
    return;
  }
  w.warmI = Math.max(0, i);
  const secs = w.warmup[w.warmI]?.secs;
  if (d > 0 && secs) startWarmTimer(w, now, secs);
};

const warmNext = (w: Workout, out: Out, now: number) => {
  const it = w.warmup[w.warmI];
  if (it) w.warmed[it.id] = true;
  out.sounds.push('chime');
  warmGo(w, out, now, 1);
};

// WHY: the time only changes after the 3, 2, 1, and never to a goal below what has already passed.
const warmAdjust = (w: Workout, now: number, d: number) => {
  if (!w.warmEnd) return;
  const goal = warmGoal(w),
    elapsed = goal - (w.warmEnd - clockOf(w, now)) / 1000;
  if (elapsed < 0) return;
  const newGoal = Math.max(5, goal + d);
  if (newGoal <= elapsed + 1) return;
  w.warmEnd += (newGoal - goal) * 1000;
  w.warmTotal = newGoal;
};

const pause = (w: Workout, now: number) => {
  if (!w.pausedAt) {
    w.pausedAt = now;
    return;
  }
  const delta = now - w.pausedAt;
  if (w.restEnd) w.restEnd += delta;
  if (w.warmEnd) w.warmEnd += delta;
  if (w.holdStart) w.holdStart += delta;
  w.pausedAt = null;
  w.cue = null;
};

const changeLevel = (w: Workout, ev: Extract<WorkoutEvent, { type: 'changeLevel' }>) => {
  const { slot, prescription, idx } = ev;
  w.logged[slot] = {
    ...loggedOf(w, slot),
    levelId: prescription.level.id,
    level: prescription.level,
    sets: [],
    targets: prescription.targets,
  };
  w.levels[slot] = { ...w.levels[slot], idx };
  if (w.phase === 'set' && curStep(w).slot === slot) setDefault(w);
};

const timerCues = (w: Workout, out: Out, prefix: string, total: number, elapsed: number) => {
  if (elapsed < 0) {
    if (elapsed >= -COUNTDOWN_SECS)
      cue(w, out, prefix + String(Math.ceil(-elapsed)), Math.ceil(-elapsed));
  } else if (elapsed < 1) cue(w, out, prefix + 'go', 0);
  else if (total - elapsed <= 3 && total - elapsed > 0 && total > 6)
    cue(w, out, prefix + 'e' + String(Math.ceil(total - elapsed)), 1);
};

const tick = (w: Workout, out: Out, now: number) => {
  if (w.pausedAt) return;
  if (w.phase === 'rest') {
    const rem = (w.restEnd - now) / 1000;
    if (rem > 0 && rem <= 3)
      cue(w, out, 'r' + String(w.i) + ':' + String(Math.ceil(rem)), Math.ceil(rem));
    if (rem <= 0) {
      w.cue = null;
      out.sounds.push('go');
      goNextSet(w, out, now, 0);
    }
  } else if (w.phase === 'warmup' && w.warmEnd > 0) {
    const g = warmGoal(w),
      el = g - (w.warmEnd - now) / 1000;
    timerCues(w, out, 'w' + String(w.warmI) + ':', g, el);
    if (el >= g) {
      w.cue = null;
      warmNext(w, out, now);
    }
  } else if (w.phase === 'set' && w.holdStart) {
    const g = w.holdTotal || target(w),
      el = (now - w.holdStart) / 1000;
    timerCues(w, out, 'h' + String(w.i) + ':', g, el);
    if (el >= g) {
      w.cue = null;
      log(w, out, now, true);
    }
  }
};

// eslint-disable-next-line complexity -- WHY: one case per event keeps every event under the exhaustiveness check.
const apply = (w: Workout, out: Out, now: number, ev: WorkoutEvent) => {
  switch (ev.type) {
    case 'begin':
      begin(w, out, now);
      return;
    case 'hit':
      log(w, out, now, true);
      return;
    case 'miss':
      log(w, out, now, false);
      return;
    case 'skip':
      w.skipped.push(curStep(w).slot);
      goNextSet(w, out, now);
      return;
    case 'back':
      back(w);
      return;
    case 'holdStart':
      w.holdTotal = Math.max(1, w.value ?? 0);
      w.holdStart = now + COUNTDOWN_SECS * 1000;
      w.cue = null;
      return;
    case 'pause':
      pause(w, now);
      return;
    case 'restAdd':
      w.restEnd += REST_ADD_SECS * 1000;
      w.restTotal += REST_ADD_SECS;
      return;
    case 'restSkip':
      goNextSet(w, out, now);
      return;
    case 'warmNext':
      warmNext(w, out, now);
      return;
    case 'warmSkip':
      warmGo(w, out, now, 1);
      return;
    case 'warmBack':
      warmGo(w, out, now, -1);
      return;
    case 'warmTimer': {
      const secs = w.warmup[w.warmI]?.secs;
      if (secs) startWarmTimer(w, now, secs);
      return;
    }
    case 'warmAdjust':
      warmAdjust(w, now, ev.d);
      return;
    case 'warmSwap':
      w.warmup = ev.warmup;
      w.warmI = Math.min(w.warmI, w.warmup.length - 1);
      return;
    case 'changeLevel':
      changeLevel(w, ev);
      return;
    case 'finish':
      finish(w, out, now);
      return;
    case 'tick':
      tick(w, out, now);
      return;
  }
};

// WHY: a JSON round trip, not structuredClone, so a set left empty by a level change becomes null
// here exactly as it does in the saved draft.
const copy = (workout: Workout): Workout => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- WHY: JSON.parse returns any, and the copy has the type of its source.
  const w: Workout = JSON.parse(JSON.stringify(workout));
  return w;
};

export const advance = (workout: Workout, event: WorkoutEvent, now: number): Advanced => {
  if (workout.phase === 'summary') return { workout, sounds: [], finished: undefined };
  const w = copy(workout);
  const out: Out = { sounds: [], finished: undefined };
  apply(w, out, now, event);
  return { workout: w, sounds: out.sounds, finished: out.finished };
};
