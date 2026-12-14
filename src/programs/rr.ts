import { EQ_BAR, EQ_DIP } from '../exercises/index.ts';
import type { Slot } from '../exercises/index.ts';

export type WarmupItem = Readonly<{
  id: string;
  name: string;
  n: string;
  unit: string;
  how: readonly string[];
  label?: string;
  equip?: string;
  q?: string;
  // WHY: the key in VIDEOS of an item that shows another exercise's video.
  video?: string;
  secs?: number;
  alts?: readonly WarmupItem[];
}>;
export type WarmupExtra = WarmupItem &
  Readonly<{ slot: Slot; minIdx: number; prevLevel?: boolean }>;

export const PAIRS = [
  ['pullup', 'squat'],
  ['dip', 'hinge'],
  ['row', 'pushup'],
] as const satisfies readonly (readonly [Slot, Slot])[];
export const CORE = ['core_ae', 'core_ar', 'core_ex'] as const satisfies readonly Slot[];
export const SLOT_ORDER: readonly Slot[] = [...PAIRS.flat(), ...CORE];

// WHY: the RR trains 3 times a week, so a week with 3 workouts meets the goal.
export const WEEK_GOAL = 3;

export const START_LEVELS = {
  pushup: 3,
  row: 1,
  squat: 1,
  pullup: 0,
  dip: 0,
  hinge: 0,
  core_ae: 0,
  core_ar: 0,
  core_ex: 0,
} as const satisfies Readonly<Record<Slot, number>>;

export const WARMUP = [
  // WHY: the wrists come first because the scapular push-up swap loads them on straight arms.
  {
    id: 'wrist',
    name: 'GMB wrist prep',
    n: '10 or more',
    unit: 'of each movement',
    q: 'GMB wrist prep',
    how: [
      'Place your hands on the floor and do smooth wrist movements',
      'Forward and back, side to side and in circles',
      'Do not force it. Stop if it hurts',
    ],
  },
  {
    id: 'shoulder',
    name: "Yuri's shoulder band warmup",
    n: '5 to 10',
    unit: 'reps',
    equip: 'resistance band or a t-shirt',
    q: 'Yuri shoulder band warmup',
    how: [
      'Hold the band, or a t-shirt, with straight arms and hands far apart',
      'Take the band over your head to behind your body and come back the same way',
      'Slowly and with straight elbows. If it gets stuck, widen your hands',
    ],
    // WHY: these swaps are not from the guide, and the app labels them that way.
    alts: [
      {
        id: 'shoulder_wall',
        label: 'Wall slides',
        name: 'Wall slides',
        n: '5 to 10',
        unit: 'reps',
        q: 'wall slide shoulder mobility',
        how: [
          'Stand with your back, head and forearms against a wall, elbows bent',
          'Slide the arms up the wall as far as you can, keeping the ribs down and the forearms touching',
          'Slide back down slowly and repeat',
        ],
      },
      {
        id: 'shoulder_scap',
        label: 'Scapular push-ups',
        name: 'Scapular push-ups',
        n: '5 to 10',
        unit: 'reps',
        q: 'scapular push ups',
        how: [
          'In a push-up position with locked arms',
          'Let the chest sink between the shoulder blades, then push the floor away and spread the shoulder blades apart',
          'Elbows stay straight the whole time. Only the shoulder blades move',
        ],
      },
    ],
  },
  {
    id: 'sky',
    name: 'Squat sky reaches',
    n: '5',
    unit: 'reps per side',
    q: 'squat sky reaches',
    how: [
      'Drop into a deep squat, feet shoulder width apart',
      'At the bottom, reach one arm up and open the chest',
      'Bring it back, reach with the other arm, and keep alternating. Stand up when you finish',
    ],
  },
  {
    id: 'deadbug',
    name: 'Deadbugs',
    n: '30',
    unit: 'seconds',
    secs: 30,
    q: 'dead bug exercise',
    how: [
      'Lying down, arms straight up and knees bent in the air',
      'Keep your lower back on the floor the whole time',
      'Extend one arm and the opposite leg, come back and switch',
    ],
  },
] as const satisfies readonly WarmupItem[];
export const WARMUP_EXTRAS = [
  {
    id: 'x_arch',
    slot: 'pullup',
    minIdx: 2,
    name: 'Arch hangs',
    n: '10',
    unit: 'reps',
    equip: EQ_BAR,
    q: 'arch hang pull up progression',
    how: [
      'Hanging from the bar with straight elbows',
      'Push your chest away from the bar and bring the shoulder blades together, forming an arch',
      'Release and repeat without bending the elbows',
    ],
  },
  {
    id: 'x_sup',
    slot: 'dip',
    minIdx: 1,
    name: 'Support hold',
    n: '30',
    unit: 'seconds',
    secs: 30,
    equip: EQ_DIP,
    q: 'parallel bar support hold',
    how: [
      'Straight arms and shoulder blades down',
      'Tight body, without shrugging the shoulders',
      'If you need to, help with your feet on the floor',
    ],
  },
  {
    id: 'x_squat',
    slot: 'squat',
    minIdx: 3,
    prevLevel: true,
    name: 'Easier squat progression',
    n: '10',
    unit: 'reps',
    how: [
      "This is the squat exercise one level below today's",
      'Do it with clean technique, without rushing',
    ],
  },
  {
    id: 'x_hinge',
    slot: 'hinge',
    minIdx: 3,
    prevLevel: true,
    name: 'Easier hinge progression',
    n: '10',
    unit: 'reps',
    how: [
      "This is the hinge exercise one level below today's",
      'Do it with clean technique, without rushing',
    ],
  },
] as const satisfies readonly WarmupExtra[];
