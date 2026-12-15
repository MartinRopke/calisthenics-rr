// WHY: the browser copy, the server answer, the backup and the draft arrive untyped, so Zod checks
// them here. Every object keeps the keys it does not name, so a load followed by a save loses nothing.
import { z } from 'zod';
import { SLOT_ORDER } from '../programs/index.ts';
import type { Workout } from '../workout/index.ts';

const kind = z.enum(['reps', 'hold']);

const isPlainObject = (x: unknown): x is Readonly<Record<string, unknown>> =>
  x !== null && typeof x === 'object' && !Array.isArray(x);

// WHY: older history saved some numbers as text ("8"). Reading them as numbers keeps their value.
const numeric = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : v),
  z.number()
);

// WHY: in settings and levels the smallest part is one field, so a field that fails leaves the
// current value and the good fields beside it still count.
const fieldByField = <S extends z.ZodObject>(schema: S) =>
  z.preprocess((raw) => {
    if (!isPlainObject(raw)) return raw;
    const shape: Readonly<Record<string, z.core.$ZodType>> = schema.shape;
    return Object.fromEntries(
      Object.entries(raw).filter(([k, v]) => {
        const field = shape[k];
        return !field || z.safeParse(field, v).success;
      })
    );
  }, schema);

export const StoredEntrySchema = z.looseObject({
  levelId: z.string().exactOptional(),
  name: z.string().exactOptional(),
  kind: kind.exactOptional(),
  perSide: z.boolean().exactOptional(),
  sets: z.array(numeric.nullable()).exactOptional(),
  targets: z.array(numeric).exactOptional(),
  promotedTo: z.string().exactOptional(),
});

// WHY: an id saved as a number is the same id, so it reads as text.
const sessionId = z.preprocess((v) => (typeof v === 'number' ? String(v) : v), z.string().min(1));

export const StoredSessionSchema = z.looseObject({
  id: sessionId,
  date: z.string(),
  durationSec: numeric.exactOptional(),
  warmup: numeric.exactOptional(),
  entries: z.record(z.string(), StoredEntrySchema).exactOptional(),
});
export type StoredSession = z.infer<typeof StoredSessionSchema>;

export const SettingsPatchSchema = fieldByField(
  z.looseObject({
    hasBar: z.boolean().exactOptional(),
    hasDip: z.boolean().exactOptional(),
    hasRings: z.boolean().exactOptional(),
    hasAnchor: z.boolean().exactOptional(),
    restMain: numeric.exactOptional(),
    restCore: numeric.exactOptional(),
    warmAlt: z.record(z.string(), z.string()).exactOptional(),
  })
);

export const LevelPatchSchema = fieldByField(
  z.looseObject({
    path: z.string().exactOptional(),
    idx: numeric.exactOptional(),
  })
);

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
  needsRings: z.boolean().default(false),
  needsAnchor: z.boolean().default(false),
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
  hasRings: z.boolean().exactOptional(),
  hasAnchor: z.boolean().exactOptional(),
}) satisfies z.ZodType<Workout>;
