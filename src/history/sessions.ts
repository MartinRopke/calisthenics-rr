import { LADDERS } from '../exercises/index.ts';
import type { LevelChoice, Slot } from '../exercises/index.ts';

// WHY: the shell and the tests change the stored level in place, so this is the writable LevelChoice.
type StoredLevel = { -readonly [K in keyof LevelChoice]: LevelChoice[K] };
import { START_LEVELS } from '../programs/index.ts';
import type { FinishResult } from '../workout/index.ts';
import type { StoredSession } from './schemas.ts';

export type Settings = {
  hasBar: boolean;
  hasDip: boolean;
  hasRings: boolean;
  hasAnchor: boolean;
  restMain: number;
  restCore: number;
  warmAlt?: Record<string, string>;
};
// WHY: stored parts the app cannot read, kept exactly as stored so the next save writes them back:
// whole sessions, and entries by the id of the session that holds them.
export type Unreadable = {
  sessions: unknown[];
  entries: Record<string, Record<string, unknown>>;
};
export type State = {
  v: number;
  settings: Settings;
  levels: Record<Slot, StoredLevel>;
  sessions: StoredSession[];
  unreadable?: Unreadable;
  schemaVersion?: number;
};
type StoredEntry = NonNullable<StoredSession['entries']>[string];
type Point = Readonly<{
  date: string;
  total: number;
  sets: StoredEntry['sets'];
  name: StoredEntry['name'];
  kind: StoredEntry['kind'];
  promoted: boolean;
  promotedTo: string;
}>;

const level = (slot: Slot): StoredLevel => ({
  path: LADDERS[slot].defaultPath,
  idx: START_LEVELS[slot],
});

export const defaultState = (): State => {
  return {
    v: 1,
    settings: {
      hasBar: false,
      hasDip: false,
      hasRings: false,
      hasAnchor: false,
      restMain: 90,
      restCore: 60,
    },
    levels: {
      pushup: level('pushup'),
      row: level('row'),
      squat: level('squat'),
      pullup: level('pullup'),
      dip: level('dip'),
      hinge: level('hinge'),
      core_ae: level('core_ae'),
      core_ar: level('core_ar'),
      core_ex: level('core_ex'),
    },
    sessions: [],
  };
};

export const sortSessions = <T extends Readonly<{ date: string; id: string }>>(
  sessions: T[]
): T[] => {
  return sessions.sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1
  );
};

// WHY: only the promoted exercises take the result's level, so a level changed after the workout
// started is kept.
export const applyFinish = <S extends Readonly<Pick<State, 'levels' | 'sessions'>>>(
  state: S,
  result: Pick<FinishResult, 'session' | 'promotions' | 'levels'>
): S => {
  const sessions: StoredSession[] = result.session
    ? state.sessions.concat([result.session])
    : state.sessions.slice();
  const levels = { ...state.levels };
  for (const p of result.promotions) levels[p.slot] = result.levels[p.slot];
  return { ...state, levels, sessions: sortSessions(sessions) };
};

export const seriesFor = (state: Readonly<Pick<State, 'sessions'>>, slot: Slot): Point[] => {
  const out: Point[] = [];
  state.sessions.forEach((s) => {
    const e = s.entries?.[slot];
    if (!e?.sets?.length) return;
    let tot = 0;
    e.sets.forEach((x) => {
      tot += x ?? 0;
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

// WHY: the exercise sheet lists the last three workouts with the exercise, newest first.
export const recentRecords = (state: Readonly<Pick<State, 'sessions'>>, slot: Slot): Point[] =>
  seriesFor(state, slot).slice(-3).reverse();

// WHY: Progress counts each exercise that moved up a level, so one workout can bring several.
export const levelUps = (state: Readonly<Pick<State, 'sessions'>>): number =>
  state.sessions.reduce(
    (n, s) => n + Object.values(s.entries ?? {}).filter((e) => e.promotedTo).length,
    0
  );

// WHY: deleting a session keeps the level ups it caused, and the confirmation says so.
export const causedLevelUp = (state: Readonly<Pick<State, 'sessions'>>, id: string): boolean => {
  const session = state.sessions.find((s) => s.id === id);
  return !!session && levelUps({ sessions: [session] }) > 0;
};

// WHY: a session shorter than a minute still reads "1 min", and one saved without its length
// shows none.
export const sessionMinutes = (session: Readonly<Pick<StoredSession, 'durationSec'>>) =>
  session.durationSec ? Math.max(1, Math.round(session.durationSec / 60)) : null;
