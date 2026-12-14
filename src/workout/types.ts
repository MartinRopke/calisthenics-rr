import type { SoundName } from '../shared/index.ts';
import type { Level, LevelChoice, Slot } from '../exercises/index.ts';
import type { Prescription } from '../progression/index.ts';
import type { Step, WarmupStep } from '../programs/index.ts';
import type { FinishResult, Session } from './finish.ts';

export type Phase = 'warmup' | 'set' | 'rest' | 'summary';
export type Logged = {
  levelId: string;
  level: Level;
  // WHY: a set left empty by a level change during the workout becomes null in the copy.
  sets: (number | null)[];
  targets: readonly number[];
  rest: number;
};
export type Workout = {
  v: number;
  startedAt: number;
  phase: Phase;
  warmup: readonly WarmupStep[];
  warmed: Record<string, boolean>;
  warmI: number;
  warmEnd: number;
  warmTotal: number;
  steps: readonly Step[];
  i: number;
  levels: Record<Slot, LevelChoice>;
  logged: Partial<Record<Slot, Logged>>;
  skipped: Slot[];
  value: number | null;
  side: number;
  right: number | null;
  restEnd: number;
  restTotal: number;
  holdStart: number | null;
  holdTotal: number;
  pausedAt: number | null;
  cue: string | null;
  // WHY: optional, so a draft saved before the rings setting still loads. Missing means no rings.
  hasRings?: boolean;
  // WHY: optional for the same reason. Missing means no band or anchor.
  hasAnchor?: boolean;
};
export type WorkoutEvent =
  | Readonly<{ type: 'begin' }>
  | Readonly<{ type: 'hit' }>
  | Readonly<{ type: 'miss' }>
  | Readonly<{ type: 'skip' }>
  | Readonly<{ type: 'back' }>
  | Readonly<{ type: 'holdStart' }>
  | Readonly<{ type: 'pause' }>
  | Readonly<{ type: 'restAdd' }>
  | Readonly<{ type: 'restSkip' }>
  | Readonly<{ type: 'warmNext' }>
  | Readonly<{ type: 'warmSkip' }>
  | Readonly<{ type: 'warmBack' }>
  | Readonly<{ type: 'warmTimer' }>
  | Readonly<{ type: 'warmAdjust'; d: number }>
  | Readonly<{ type: 'warmSwap'; warmup: readonly WarmupStep[] }>
  | Readonly<{
      type: 'changeLevel';
      slot: Slot;
      idx: number;
      prescription: Pick<Prescription, 'level' | 'targets'>;
    }>
  | Readonly<{ type: 'finish' }>
  | Readonly<{ type: 'tick' }>;
export type Finished = FinishResult & Readonly<{ durationSec: number }>;
export type Advanced = Readonly<{
  workout: Workout;
  sounds: readonly SoundName[];
  finished: Finished | undefined;
}>;
// WHY: what the last screen of a workout shows once it finished.
export type Summary = Readonly<{
  entries: Session['entries'];
  promotions: Finished['promotions'];
  durationSec: number;
}>;
