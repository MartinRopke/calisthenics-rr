// WHY: createHistoryStore takes fetch, localStorage and the clock as arguments so Node tests need no
// browser. The file wins over the browser copy except while that copy is marked unsynced (ADR 0013).

import { isSlot } from '../exercises/index.ts';
import { WORKOUT_VERSION } from '../workout/index.ts';
import type { Workout } from '../workout/index.ts';
import {
  BackupSchema,
  DraftSchema,
  LevelPatchSchema,
  SettingsPatchSchema,
  StoredEntrySchema,
  StoredSessionSchema,
} from './schemas.ts';
import type { StoredSession } from './schemas.ts';
import { sortSessions } from './sessions.ts';
import type { State, Unreadable } from './sessions.ts';

export const SCHEMA_VERSION = 1;
export const LS_KEY = 'treinoRR.v1';
export const DRAFT_KEY = 'treinoRR.draft';
export const UNSYNCED_KEY = 'treinoRR.unsynced';
const API_URL = '/api/state';
const DRAFT_MAX_AGE_MS = 8 * 3600 * 1000;

type Stored = Readonly<Record<string, unknown>>;
type Answer = Readonly<{ ok: boolean; json?: () => Promise<unknown> }>;
type Fetch = (url: string, init?: RequestInit) => Promise<Answer>;
type BrowserStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type SyncStatus = 'loading' | 'file' | 'file-error' | 'local';
type StoreOptions = Readonly<{
  fetch?: Fetch | null;
  localStorage?: BrowserStorage | null;
  timeoutMs?: number;
  now?: () => number;
}>;

const isPlainObject = (x: unknown): x is Stored =>
  x !== null && typeof x === 'object' && !Array.isArray(x);

// WHY: state saved before versioning has no schemaVersion, so it keeps every field and gets the stamp.
export const migrate = (obj: unknown): Stored | null => {
  if (!isPlainObject(obj)) return null;
  return typeof obj.schemaVersion === 'number'
    ? { ...obj }
    : { ...obj, schemaVersion: SCHEMA_VERSION };
};

// WHY: `sessions` stays an array because server/main.ts checks it. The unreadable parts go back where
// they were stored, so a load followed by a save loses nothing.
export const serializeState = (state: Readonly<State>): string => {
  const { unreadable, ...rest } = state;
  const sessions: unknown[] = rest.sessions.map((x) => {
    const bad = unreadable?.entries[x.id];
    return bad ? { ...x, entries: { ...bad, ...x.entries } } : x;
  });
  sessions.push(...(unreadable?.sessions ?? []));
  return JSON.stringify({ ...rest, sessions, schemaVersion: SCHEMA_VERSION });
};

export const parseState = (raw: string | null): Stored | null => {
  if (!raw) return null;
  try {
    return migrate(JSON.parse(raw));
  } catch {
    return null;
  }
};

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> => {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      reject(new Error('timeout'));
    }, ms);
    promise.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(t);
        reject(e instanceof Error ? e : new Error(String(e)));
      }
    );
  });
};

// WHY: a stored part that fails its schema is dropped and the current value stays, one field at a
// time, the way a session without an id was always dropped.
const knownLevels = (levels: State['levels'], from: unknown): State['levels'] => {
  const out = { ...levels };
  if (!isPlainObject(from)) return out;
  for (const [k, v] of Object.entries(from)) {
    const patch = LevelPatchSchema.safeParse(v);
    if (isSlot(k) && patch.success) out[k] = { ...out[k], ...patch.data };
  }
  return out;
};
const knownSettings = (settings: State['settings'], from: unknown): State['settings'] => {
  const patch = SettingsPatchSchema.safeParse(from);
  return patch.success ? { ...settings, ...patch.data } : { ...settings };
};

type Read = { sessions: StoredSession[]; unreadable: Unreadable };

// WHY: only a session without an id is dropped, as it always was. A session or entry the app cannot
// read is kept as stored in `unreadable`, and an unreadable entry leaves the rest of its session shown.
const readSession = (x: unknown, into: Read) => {
  if (!isPlainObject(x) || !x.id) return;
  const good: Record<string, unknown> = {};
  const bad: Record<string, unknown> = {};
  if (isPlainObject(x.entries))
    for (const [k, v] of Object.entries(x.entries)) {
      if (StoredEntrySchema.safeParse(v).success) good[k] = v;
      else bad[k] = v;
    }
  const s = StoredSessionSchema.safeParse(isPlainObject(x.entries) ? { ...x, entries: good } : x);
  if (!s.success) {
    into.unreadable.sessions.push(x);
    return;
  }
  into.sessions.push(s.data);
  if (Object.keys(bad).length > 0)
    into.unreadable.entries[s.data.id] = { ...into.unreadable.entries[s.data.id], ...bad };
};
const readSessions = (from: unknown): Read => {
  const into: Read = { sessions: [], unreadable: { sessions: [], entries: {} } };
  if (Array.isArray(from)) for (const x of from) readSession(x, into);
  return into;
};
const withUnreadable = (state: State, unreadable: Unreadable): State => {
  const empty = unreadable.sessions.length === 0 && Object.keys(unreadable.entries).length === 0;
  if (empty) return state;
  return { ...state, unreadable };
};
const idOf = (x: unknown): unknown => (isPlainObject(x) ? x.id : undefined);

const withDefaults = (loaded: Stored | null, defaults: Readonly<State>): State => {
  const base = loaded ?? {};
  const read = readSessions(base.sessions);
  return withUnreadable(
    {
      ...defaults,
      settings: knownSettings(defaults.settings, base.settings),
      levels: knownLevels(defaults.levels, base.levels),
      sessions: read.sessions,
    },
    read.unreadable
  );
};

export const backupText = (state: Readonly<State>): string =>
  JSON.stringify({
    v: 1,
    settings: state.settings,
    levels: state.levels,
    sessions: state.sessions,
  });

// WHY: throws on a backup without levels or sessions, so the caller can tell the person it is invalid.
export const mergeBackup = (state: Readonly<State>, raw: unknown): State => {
  const backup = BackupSchema.parse(raw);
  const settings = knownSettings(state.settings, backup.settings);
  const levels = knownLevels(state.levels, backup.levels);
  const seen = new Set<unknown>(state.sessions.map((x) => x.id));
  for (const x of state.unreadable?.sessions ?? []) seen.add(idOf(x));
  const read = readSessions(backup.sessions);
  const sessions = state.sessions.slice();
  const unreadable: Unreadable = {
    sessions: [...(state.unreadable?.sessions ?? [])],
    entries: { ...state.unreadable?.entries },
  };
  for (const x of read.sessions)
    if (!seen.has(x.id)) {
      sessions.push(x);
      seen.add(x.id);
      const bad = read.unreadable.entries[x.id];
      if (bad) unreadable.entries[x.id] = bad;
    }
  for (const x of read.unreadable.sessions)
    if (!seen.has(idOf(x))) {
      unreadable.sessions.push(x);
      seen.add(idOf(x));
    }
  return withUnreadable(
    { ...state, settings, levels, sessions: sortSessions(sessions) },
    unreadable
  );
};

const parseDraft = (raw: string | null, now: number): Workout | null => {
  try {
    const d = DraftSchema.safeParse(JSON.parse(raw ?? 'null'));
    if (
      d.success &&
      d.data.v === WORKOUT_VERSION &&
      d.data.startedAt &&
      now - d.data.startedAt < DRAFT_MAX_AGE_MS
    )
      return d.data;
  } catch {
    // WHY: a corrupt draft, or one saved by older code, is not offered.
  }
  return null;
};

const defaultFetch = (): Fetch | null =>
  typeof globalThis.fetch === 'function' ? (url, init) => globalThis.fetch(url, init) : null;

// WHY: defaults are read lazily so importing this file in Node never touches browser globals.
export const createHistoryStore = ({
  fetch: fetchFn = defaultFetch(),
  localStorage: ls = globalThis.localStorage,
  timeoutMs = 3000,
  now = Date.now,
}: StoreOptions = {}) => {
  const lsGet = (key: string): string | null => {
    try {
      return ls ? ls.getItem(key) : null;
    } catch {
      return null;
    }
  };
  const lsSet = (key: string, value: string) => {
    try {
      if (ls) ls.setItem(key, value);
    } catch {
      // WHY: storage may be full or blocked, and the browser copy is only a cache.
    }
  };
  const lsRemove = (key: string) => {
    try {
      if (ls) ls.removeItem(key);
    } catch {
      // WHY: removal is best effort, like every browser storage call here.
    }
  };

  let status: SyncStatus = 'loading';
  let fileMode = false;
  const listeners: ((code: SyncStatus) => void)[] = [];
  const setStatus = (code: SyncStatus) => {
    if (code === status) return;
    status = code;
    for (const fn of listeners) fn(code);
  };
  const markUnsynced = (on: boolean) => {
    if (on) lsSet(UNSYNCED_KEY, '1');
    else lsRemove(UNSYNCED_KEY);
  };

  const loadFile = async (): Promise<Stored | null> => {
    if (!fetchFn) return null;
    try {
      const r = await withTimeout(fetchFn(API_URL, { cache: 'no-store' }), timeoutMs);
      if (!r.ok || !r.json) return null;
      return migrate(await r.json());
    } catch {
      return null;
    }
  };
  const putFile = async (body: string): Promise<boolean> => {
    if (!fetchFn) return false;
    try {
      const r = await withTimeout(
        fetchFn(API_URL, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body,
        }),
        timeoutMs
      );
      return r.ok;
    } catch {
      return false;
    }
  };

  // WHY: saves to the file run one at a time, and while one is in flight only the newest state waits, so
  // an older state never overwrites a newer one.
  let pending: string | null = null;
  let running: Promise<void> | null = null;
  const drain = async () => {
    while (pending) {
      const body = pending;
      pending = null;
      const ok = await putFile(body);
      markUnsynced(!ok);
      setStatus(ok ? 'file' : 'file-error');
    }
    running = null;
  };

  const save = (state: Readonly<State>): Promise<void> => {
    const body = serializeState(state);
    lsSet(LS_KEY, body);
    if (!fileMode) {
      markUnsynced(true);
      return Promise.resolve();
    }
    pending = body;
    running ??= drain();
    return running;
  };

  const load = async (defaults: Readonly<State>): Promise<State> => {
    const local = parseState(lsGet(LS_KEY));
    const unsynced = lsGet(UNSYNCED_KEY) === '1';
    const file = await loadFile();
    if (!file) {
      setStatus('local');
      return withDefaults(local, defaults);
    }
    fileMode = true;
    const neverWritten = !Array.isArray(file.sessions);
    if (local && (unsynced || neverWritten)) {
      const state = withDefaults(local, defaults);
      await save(state);
      return state;
    }
    const state = withDefaults(file, defaults);
    lsSet(LS_KEY, serializeState(state));
    markUnsynced(false);
    setStatus('file');
    return state;
  };

  const saveDraft = (w: Readonly<Workout> | null) => {
    if (w && w.phase !== 'summary') lsSet(DRAFT_KEY, JSON.stringify(w));
  };
  const clearDraft = () => {
    lsRemove(DRAFT_KEY);
  };
  const loadDraft = (): Workout | null => parseDraft(lsGet(DRAFT_KEY), now());

  return {
    load,
    save,
    status: () => status,
    onStatus: (fn: (code: SyncStatus) => void) => listeners.push(fn),
    saveDraft,
    clearDraft,
    loadDraft,
  };
};
