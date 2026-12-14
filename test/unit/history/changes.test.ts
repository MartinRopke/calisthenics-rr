import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import {
  adjustRest,
  defaultState,
  deleteSession,
  pickLevel,
  pickPath,
  startOver,
  swapWarmup,
  toggleSetting,
} from '../../../src/history/index.ts';

const fresh = () => defaultState();
const session = (id: string) => ({ id, date: '2026-11-16', entries: {} });
const withSessions = (...ids: string[]) => ({ ...fresh(), sessions: ids.map(session) });

describe('changes to the history', () => {
  it('moves an exercise to another level and keeps its path', () => {
    const s = pickLevel(fresh(), 'squat', 4);
    assert.deepEqual(s.levels.squat, { ...fresh().levels.squat, idx: 4 });
  });

  it('ignores a level change for an unknown exercise', () => {
    const s = fresh();
    assert.equal(pickLevel(s, 'nope', 1), s);
  });

  it('starts a new path at its first level', () => {
    assert.deepEqual(pickPath(fresh(), 'core_ae', 'hlr').levels.core_ae, {
      path: 'hlr',
      idx: 0,
    });
  });

  it('changes nothing when the same path is picked', () => {
    const s = fresh();
    assert.equal(pickPath(s, 'squat', s.levels.squat.path), s);
  });

  it('turns a switch on', () => {
    assert.equal(toggleSetting(fresh(), 'hasDip').settings.hasDip, true);
  });

  it('turns the rings switch on', () => {
    assert.equal(toggleSetting(fresh(), 'hasRings').settings.hasRings, true);
  });

  it('turns a switch off', () => {
    const on = toggleSetting(fresh(), 'hasBar');
    assert.equal(toggleSetting(on, 'hasBar').settings.hasBar, false);
  });

  it('changes a rest time in steps of 15 seconds', () => {
    assert.equal(adjustRest(fresh(), 'restMain', -1).settings.restMain, 75);
  });

  it('keeps a rest time at 30 seconds or more', () => {
    assert.equal(adjustRest(fresh(), 'restCore', -3).settings.restCore, 30);
  });

  it('keeps a rest time at 300 seconds or less', () => {
    assert.equal(adjustRest(fresh(), 'restMain', 20).settings.restMain, 300);
  });

  it('records a warm-up swap', () => {
    assert.deepEqual(swapWarmup(fresh(), 'band', 'towel').settings.warmAlt, { band: 'towel' });
  });

  it('drops a warm-up swap when the original is picked again', () => {
    const swapped = swapWarmup(fresh(), 'band', 'towel');
    assert.deepEqual(swapWarmup(swapped, 'band', '').settings.warmAlt, {});
  });

  it('keeps the swaps of other warm-up items', () => {
    const one = swapWarmup(fresh(), 'band', 'towel');
    assert.deepEqual(swapWarmup(one, 'other', 'wall').settings.warmAlt, {
      band: 'towel',
      other: 'wall',
    });
  });

  it('leaves the old settings untouched on a swap', () => {
    const s = fresh();
    swapWarmup(s, 'band', 'towel');
    assert.equal(s.settings.warmAlt, undefined);
  });

  it('deletes one workout from the history', () => {
    assert.deepEqual(deleteSession(withSessions('a', 'b'), 'a').sessions, [session('b')]);
  });

  it('starts over with fresh data but keeps the equipment switches', () => {
    const changed = adjustRest(withSessions('a'), 'restMain', 2);
    const s = (['hasDip', 'hasBar', 'hasRings', 'hasAnchor'] as const).reduce(
      (state, kind) => toggleSetting(state, kind),
      changed
    );
    assert.deepEqual(startOver(s), {
      ...fresh(),
      settings: {
        ...fresh().settings,
        hasDip: true,
        hasBar: true,
        hasRings: true,
        hasAnchor: true,
      },
    });
  });
});
