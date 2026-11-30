import { SLOTS, ladderOf } from '../exercises/index.ts';
import { PAIRS, CORE, WARMUP, WARMUP_EXTRAS } from './rr.js';

export const isActive = (state, slot) => {
  if (SLOTS[slot].needsBar && !state.settings.hasBar) return false;
  if (SLOTS[slot].needsDip && !state.settings.hasDip) return false;
  return true;
};

export const buildSteps = (state) => {
  const steps = [];
  const group = (slots, kind) => {
    const act = slots.filter((s) => {
      return isActive(state, s);
    });
    for (let set = 1; set <= 3; set++)
      act.forEach((s) => {
        steps.push({ slot: s, set: set, group: kind });
      });
  };
  PAIRS.forEach((p, i) => {
    group(p, 'p' + (i + 1));
  });
  group(CORE, 'core');
  return steps;
};

export const restSeconds = (state, slot) => {
  return SLOTS[slot].core ? state.settings.restCore : state.settings.restMain;
};

export const warmupItems = (state) => {
  const alt = (state.settings && state.settings.warmAlt) || {};
  const items = WARMUP.map((w) => {
    const a = (w.alts || []).filter((x) => {
      return x.id === alt[w.id];
    })[0];
    if (!a) return w;
    const y = {};
    Object.keys(a).forEach((k) => {
      y[k] = a[k];
    });
    y.base = w.id;
    y.fromGuide = false;
    return y;
  });
  WARMUP_EXTRAS.forEach((x) => {
    if (!(isActive(state, x.slot) && state.levels[x.slot].idx >= x.minIdx)) return;
    if (!x.prevLevel) {
      items.push(x);
      return;
    }
    const p = ladderOf(state, x.slot)[state.levels[x.slot].idx - 1];
    if (!p) return;
    const y = {};
    Object.keys(x).forEach((k) => {
      y[k] = x[k];
    });
    y.name = p.name;
    y.q = p.q;
    y.how = ["This is the level before today's", 'Do it with clean technique, without rushing'];
    items.push(y);
  });
  return items;
};
