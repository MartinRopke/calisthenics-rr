import { SLOTS, ladderOf } from '../exercises/index.ts';
import type { LevelsState, Slot, SlotInfo } from '../exercises/index.ts';
import { PAIRS, CORE, SLOT_ORDER, WARMUP, WARMUP_EXTRAS } from './rr.ts';
import type { WarmupExtra, WarmupItem } from './rr.ts';

type Settings = Readonly<{
  hasBar: boolean;
  hasDip: boolean;
  hasRings: boolean;
  hasAnchor: boolean;
  restMain: number;
  restCore: number;
  warmAlt?: Readonly<Record<string, string>>;
}>;
export type ProgramState = LevelsState & Readonly<{ settings: Settings }>;
export type Step = Readonly<{ slot: Slot; set: number; group: string }>;
export type WarmupStep = WarmupItem &
  Readonly<{
    base?: string;
    fromGuide?: boolean;
    slot?: Slot;
    minIdx?: number;
    prevLevel?: boolean;
  }>;

const slots: Readonly<Record<Slot, SlotInfo>> = SLOTS;
const extras: readonly WarmupExtra[] = WARMUP_EXTRAS;
const warmup: readonly WarmupItem[] = WARMUP;

export const isActive = (state: Pick<ProgramState, 'settings'>, slot: Slot): boolean => {
  if (slots[slot].needsBar && !state.settings.hasBar) return false;
  if (slots[slot].needsDip && !state.settings.hasDip) return false;
  return true;
};

// WHY: the number of exercises a workout has with the equipment at hand.
export const activeSlotCount = (state: Pick<ProgramState, 'settings'>): number =>
  SLOT_ORDER.filter((slot) => isActive(state, slot)).length;

export const buildSteps = (state: Pick<ProgramState, 'settings'>): readonly Step[] => {
  const steps: Step[] = [];
  const group = (groupSlots: readonly Slot[], kind: string) => {
    const act = groupSlots.filter((s) => {
      return isActive(state, s);
    });
    for (let set = 1; set <= 3; set++)
      act.forEach((s) => {
        steps.push({ slot: s, set: set, group: kind });
      });
  };
  PAIRS.forEach((p, i) => {
    group(p, 'p' + String(i + 1));
  });
  group(CORE, 'core');
  return steps;
};

export const restSeconds = (state: Pick<ProgramState, 'settings'>, slot: Slot): number => {
  return slots[slot].core ? state.settings.restCore : state.settings.restMain;
};

// WHY: a warm-up item plays its own video, kept under w.<id>, unless it borrows a level's.
export const warmupVideoKey = (item: WarmupItem): string => item.video ?? 'w.' + item.id;

export const warmupItems = (state: ProgramState): readonly WarmupStep[] => {
  const alt = state.settings.warmAlt ?? {};
  const items: WarmupStep[] = warmup.map((w) => {
    const a = (w.alts ?? []).find((x) => {
      return x.id === alt[w.id];
    });
    if (!a) return w;
    return { ...a, base: w.id, fromGuide: false };
  });
  extras.forEach((x) => {
    if (!(isActive(state, x.slot) && state.levels[x.slot].idx >= x.minIdx)) return;
    if (!x.prevLevel) {
      items.push(x);
      return;
    }
    const p = ladderOf(state, x.slot)[state.levels[x.slot].idx - 1];
    if (!p) return;
    items.push({
      ...x,
      name: p.name,
      q: p.q,
      video: p.id,
      how: ["This is the level before today's", 'Do it with clean technique, without rushing'],
    });
  });
  return items;
};
