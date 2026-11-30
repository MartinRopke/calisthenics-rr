// WHY: the browser copy, the server answer, the backup and the draft arrive untyped, so Zod checks
// them here. Every object keeps the keys it does not name, so a load followed by a save loses nothing.
import { z } from 'zod';
import { SLOT_ORDER } from '../programs/index.ts';
import type { Workout } from '../workout/index.ts';

const kind = z.enum(['reps', 'hold']);

const StoredEntrySchema = z.looseObject({
  levelId: z.string().exactOptional(),
  name: z.string().exactOptional(),
  kind: kind.exactOptional(),
  perSide: z.boolean().exactOptional(),
  sets: z.array(z.number().nullable()).exactOptional(),
  targets: z.array(z.number()).exactOptional(),
  promotedTo: z.string().exactOptional(),
});

type StoredEntry = z.infer<typeof StoredEntrySchema>;

// WHY: a broken entry drops only itself, so the rest of the workout stays in the history.
const validEntries = (raw: Readonly<Record<string, unknown>>): Record<string, StoredEntry> => {
  const out: Record<string, StoredEntry> = {};
  for (const [k, v] of Object.entries(raw)) {
    const entry = StoredEntrySchema.safeParse(v);
    if (entry.success) out[k] = entry.data;
  }
  return out;
};

export const StoredSessionSchema = z.looseObject({
  id: z.string().min(1),
  date: z.string(),
  durationSec: z.number().exactOptional(),
  warmup: z.number().exactOptional(),
  entries: z.record(z.string(), z.unknown()).transform(validEntries).exactOptional(),
});
export type StoredSession = z.infer<typeof StoredSessionSchema>;

export const SettingsPatchSchema = z.looseObject({
  hasBar: z.boolean().exactOptional(),
  hasDip: z.boolean().exactOptional(),
  restMain: z.number().exactOptional(),
  restCore: z.number().exactOptional(),
  warmAlt: z.record(z.string(), z.string()).exactOptional(),
});

export const LevelPatchSchema = z.looseObject({
  path: z.string().exactOptional(),
  idx: z.number().exactOptional(),
});

export const BackupSchema = z.looseObject({
  settings: z.unknown().optional(),
  levels: z.record(z.string(), z.unknown()),
  sessions: z.array(z.unknown()),
});

const slot = z.enum(SLOT_ORDER);
const setupOption = z.object({
  label: z.string(),
  k: z.string().exactOptional(),
  q: z.string().exactOptional(),
});
const level = z.object({
  id: z.string(),
  name: z.string(),
  kind,
  perSide: z.boolean(),
  cues: z.array(z.string()),
  equip: z.string(),
  setup: z.array(setupOption),
  std: z.string(),
  note: z.string(),
  q: z.string(),
  lo: z.number(),
  hi: z.number(),
  step: z.number(),
});
const warmupFields = {
  id: z.string(),
  name: z.string(),
  n: z.string(),
  unit: z.string(),
  how: z.array(z.string()),
  label: z.string().exactOptional(),
  equip: z.string().exactOptional(),
  q: z.string().exactOptional(),
  secs: z.number().exactOptional(),
};
const warmupAlt = z.object(warmupFields);
const warmupStep = z.object({
  ...warmupFields,
  alts: z.array(warmupAlt).exactOptional(),
  base: z.string().exactOptional(),
  fromGuide: z.boolean().exactOptional(),
  slot: slot.exactOptional(),
  minIdx: z.number().exactOptional(),
  prevLevel: z.boolean().exactOptional(),
});
const logged = z.object({
  levelId: z.string(),
  level,
  sets: z.array(z.number().nullable()),
  targets: z.array(z.number()),
  rest: z.number(),
});
const nullableNumber = z.number().nullable();

export const DraftSchema = z.object({
  v: z.number(),
  startedAt: z.number(),
  phase: z.enum(['warmup', 'set', 'rest', 'summary']),
  warmup: z.array(warmupStep),
  warmed: z.record(z.string(), z.boolean()),
  warmI: z.number(),
  warmEnd: z.number(),
  warmTotal: z.number(),
  steps: z.array(z.object({ slot, set: z.number(), group: z.string() })),
  i: z.number(),
  levels: z.record(slot, z.looseObject({ path: z.string(), idx: z.number() })),
  logged: z.partialRecord(slot, logged),
  skipped: z.array(slot),
  value: nullableNumber,
  side: z.number(),
  right: nullableNumber,
  restEnd: z.number(),
  restTotal: z.number(),
  holdStart: nullableNumber,
  holdTotal: z.number(),
  pausedAt: nullableNumber,
  cue: z.string().nullable(),
}) satisfies z.ZodType<Workout>;
