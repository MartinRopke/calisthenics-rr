import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { WORKOUT_VERSION } from '../../../src/workout/index.ts';
import { createHistoryStore, mergeBackup, LS_KEY, DRAFT_KEY } from '../../../src/history/index.ts';
import {
  defaults,
  fakeServer,
  ids,
  memoryStore,
  rawWith,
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

describe('bad data at the boundaries', () => {
  const loadFile = async (file: unknown) =>
    createHistoryStore({
      fetch: fakeServer({ file }).fetch,
      localStorage: memoryStore(),
    }).load(defaults());

  it('drops a stored session without a date or with an id that is not text', async () => {
    const file = rawWith(sess('s1'), { id: 's2', entries: {} }, { id: 7, date: '2026-10-09' });
    assert.deepEqual(ids(await loadFile(file)), ['s1']);
  });

  it('keeps a stored session and drops only its entry whose sets are not numbers', async () => {
    const entries = { squat: { levelId: 'x', sets: ['5'] }, row: { levelId: 'y', sets: [5] } };
    const got = await loadFile(rawWith({ ...sess('s1'), entries }));
    assert.deepEqual(got.sessions[0]?.entries, { row: { levelId: 'y', sets: [5] } });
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

  it('uses the browser copy when the server answers with something that is not a state', async () => {
    const ls = memoryStore({ [LS_KEY]: JSON.stringify(stateWith(sess('s1'))) });
    const store = createHistoryStore({ fetch: fakeServer({ file: [1] }).fetch, localStorage: ls });
    assert.deepEqual(ids(await store.load(defaults())), ['s1']);
    assert.equal(store.status(), 'local');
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

  it('leaves out the bad sessions of a backup', () => {
    const backup = { levels: {}, sessions: [sess('s1'), { id: 's2' }] };
    assert.deepEqual(ids(mergeBackup(stateWith(), backup)), ['s1']);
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
