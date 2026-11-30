import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { WORKOUT_VERSION } from '../../../src/workout/index.ts';
import {
  backupText,
  createHistoryStore,
  deleteSession,
  mergeBackup,
  serializeState,
  LS_KEY,
  DRAFT_KEY,
} from '../../../src/history/index.ts';
import {
  defaults,
  field,
  fakeServer,
  ids,
  memoryStore,
  rawWith,
  readJson,
  sess,
  stateWith,
} from './fake-storage.ts';

describe('old drafts', () => {
  it('rejects a draft saved by the old workout code', () => {
    const ls = memoryStore({
      [DRAFT_KEY]: JSON.stringify({ startedAt: 1000, steps: [1], phase: 'rest', warm: {} }),
    });
    const s = createHistoryStore({ fetch: null, localStorage: ls, now: () => 2000 });
    assert.equal(s.loadDraft(), null);
  });
});

describe('legacy history kept through a load and a save', () => {
  // WHY: hand-shaped data the app once wrote or a person edited, which the history before the schemas
  // kept as stored. A load followed by a save must not lose any of it.
  const legacy = () => ({
    settings: { hasBar: true, warmAlt: 5 },
    levels: {},
    sessions: [
      { id: 7, date: '2026-10-05', entries: { squat: { levelId: 'q', sets: ['8', '8', '8'] } } },
      { id: 's2', entries: { row: { levelId: 'r', sets: [5, 5, 5] } } },
      {
        id: 's3',
        date: '2026-10-09',
        entries: {
          row: { levelId: 'r', kind: 'time', sets: [5, 5, 5] },
          squat: { levelId: 'q', sets: [6, 6, 6] },
        },
      },
      { date: '2026-10-11', entries: {} },
    ],
  });
  const loadAndSave = async () => {
    const srv = fakeServer({ file: legacy() });
    const store = createHistoryStore({ fetch: srv.fetch, localStorage: memoryStore() });
    const state = await store.load(defaults());
    await store.save(state);
    return { state, saved: srv.puts.at(-1) };
  };
  const savedSession = (saved: unknown, id: unknown): unknown => {
    const sessions: unknown = field(saved, 'sessions');
    assert.ok(Array.isArray(sessions));
    const list: readonly unknown[] = sessions;
    return list.find((x) => field(x, 'id') === id);
  };

  it('reads sets saved as text as numbers', async () => {
    const { state } = await loadAndSave();
    const seven = state.sessions.find((x) => x.id === '7');
    assert.deepEqual(seven?.entries?.squat?.sets, [8, 8, 8]);
  });

  it('saves back a session without a date exactly as stored', async () => {
    const { saved } = await loadAndSave();
    assert.deepEqual(savedSession(saved, 's2'), legacy().sessions[1]);
  });

  it('saves back an entry of an unknown kind beside the readable one', async () => {
    const { saved } = await loadAndSave();
    assert.deepEqual(field(savedSession(saved, 's3'), 'entries'), legacy().sessions[2]?.entries);
  });

  it('shows the readable entries of a session that has an unreadable one', async () => {
    const { state } = await loadAndSave();
    const s3 = state.sessions.find((x) => x.id === 's3');
    assert.deepEqual(Object.keys(s3?.entries ?? {}), ['squat']);
  });

  it('drops only a session without an id', async () => {
    const { saved } = await loadAndSave();
    assert.deepEqual(ids(saved).sort(), ['7', 's2', 's3']);
  });

  it('keeps a good setting next to a bad one', async () => {
    const { state } = await loadAndSave();
    assert.deepEqual(state.settings, { ...defaults().settings, hasBar: true });
  });
});

describe('bad data at the boundaries', () => {
  const loadFile = async (file: unknown) =>
    createHistoryStore({
      fetch: fakeServer({ file }).fetch,
      localStorage: memoryStore(),
    }).load(defaults());

  it('shows neither a stored session without a date nor one with an id that is an object', async () => {
    const file = rawWith(sess('s1'), { id: 's2', entries: {} }, { id: {}, date: '2026-10-09' });
    assert.deepEqual(ids(await loadFile(file)), ['s1']);
  });

  it('keeps a stored session and shows its entries except one whose sets are not numbers', async () => {
    const entries = { squat: { levelId: 'x', sets: ['five'] }, row: { levelId: 'y', sets: [5] } };
    const got = await loadFile(rawWith({ ...sess('s1'), entries }));
    assert.deepEqual(got.sessions[0]?.entries, { row: { levelId: 'y', sets: [5] } });
  });

  it('does not read a blank text set as a number', async () => {
    const entries = { squat: { levelId: 'x', sets: [' '] } };
    const got = await loadFile(rawWith({ ...sess('s1'), entries }));
    assert.deepEqual(got.sessions[0]?.entries, {});
  });

  it('keeps a stored session with an empty set saved as null', async () => {
    const odd = { ...sess('s1'), entries: { squat: { levelId: 'x', sets: [5, null, 5] } } };
    const got = await loadFile(stateWith(odd));
    assert.deepEqual(got.sessions[0]?.entries?.squat?.sets, [5, null, 5]);
  });

  it('keeps the default settings when the stored ones have the wrong type', async () => {
    const got = await loadFile({ ...stateWith(), settings: { hasBar: 'yes' } });
    assert.deepEqual(got.settings, defaults().settings);
  });

  it('keeps the default level when the stored one has the wrong type', async () => {
    const got = await loadFile({ ...stateWith(), levels: { squat: { idx: 'two' } } });
    assert.deepEqual(got.levels, defaults().levels);
  });

  it('keeps the stored path of a level whose index has the wrong type', async () => {
    const got = await loadFile({ ...stateWith(), levels: { squat: { path: 'p2', idx: 'two' } } });
    assert.deepEqual(got.levels.squat, { ...defaults().levels.squat, path: 'p2' });
  });

  it('uses the browser copy when the server answers with something that is not a state', async () => {
    const ls = memoryStore({ [LS_KEY]: JSON.stringify(stateWith(sess('s1'))) });
    const store = createHistoryStore({ fetch: fakeServer({ file: [1] }).fetch, localStorage: ls });
    assert.deepEqual(ids(await store.load(defaults())), ['s1']);
    assert.equal(store.status(), 'local');
  });

  it('writes a backup of version 1 with the settings, levels and sessions', () => {
    const state = stateWith(sess('s1'));
    assert.deepEqual(readJson(backupText(state)), {
      v: 1,
      settings: defaults().settings,
      levels: defaults().levels,
      sessions: [sess('s1')],
    });
  });

  it('restores the sessions of its own backup into an empty history', () => {
    const backup = readJson(backupText(stateWith(sess('s1'), sess('s2'))));
    assert.deepEqual(ids(mergeBackup(stateWith(), backup)), ['s1', 's2']);
  });

  it('rejects a backup without levels', () => {
    assert.throws(() => mergeBackup(stateWith(), { sessions: [] }));
  });

  it('rejects a backup without sessions', () => {
    assert.throws(() => mergeBackup(stateWith(), { levels: {} }));
  });

  it('rejects a backup that is not an object', () => {
    assert.throws(() => mergeBackup(stateWith(), 'text'));
  });

  it('shows only the readable sessions of a backup', () => {
    const backup = { levels: {}, sessions: [sess('s1'), { id: 's2' }] };
    assert.deepEqual(ids(mergeBackup(stateWith(), backup)), ['s1']);
  });

  it('keeps the unreadable sessions and entries of a backup for the next save', () => {
    const bad = { squat: { sets: 'x' } };
    const backup = { levels: {}, sessions: [{ ...sess('s1'), entries: bad }, { id: 's2' }] };
    const saved = readJson(serializeState(mergeBackup(stateWith(), backup)));
    assert.deepEqual(field(saved, 'sessions'), [{ ...sess('s1'), entries: bad }, { id: 's2' }]);
  });

  it('adds no unreadable session of a backup whose id is already in the history', () => {
    const state = mergeBackup(stateWith(), { levels: {}, sessions: [{ id: 's2' }] });
    const twice = mergeBackup(state, { levels: {}, sessions: [{ id: 's2' }, { id: 's3' }] });
    assert.deepEqual(ids(readJson(serializeState(twice))), ['s2', 's3']);
  });

  it('drops the unreadable entries of a session when the session is deleted', () => {
    const backup = { levels: {}, sessions: [{ ...sess('s1'), entries: { squat: { sets: 'x' } } }] };
    const state = deleteSession(mergeBackup(stateWith(), backup), 's1');
    assert.deepEqual(ids(readJson(serializeState(state))), []);
  });

  it('rejects a draft whose steps are not steps', () => {
    const ls = memoryStore({
      [DRAFT_KEY]: JSON.stringify({
        v: WORKOUT_VERSION,
        startedAt: 1000,
        steps: [1],
        phase: 'set',
      }),
    });
    const s = createHistoryStore({ fetch: null, localStorage: ls, now: () => 2000 });
    assert.equal(s.loadDraft(), null);
  });
});
