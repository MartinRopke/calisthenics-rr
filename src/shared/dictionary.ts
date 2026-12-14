// WHY: every text the React screens show comes from here, so a second language is one more object
// of the same type, and a missing key in it is a compile error.
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);
const workouts = (n: number): string => `${String(n)} ${plural(n, 'workout', 'workouts')}`;
// WHY: the sets of one exercise in a workout, as the history stores them. Holds count seconds and
// every other level counts reps.
type Logged = Readonly<{
  kind?: string | undefined;
  sets?: readonly (number | null)[] | undefined;
}>;
// WHY: one set reads "1 rep" or "20 s", and several read "5 + 5 + 4 reps".
const total = ({ kind, sets = [] }: Logged): string => {
  const [only] = sets;
  if (sets.length === 1 && typeof only === 'number')
    return kind === 'hold' ? `${String(only)} s` : `${String(only)} ${plural(only, 'rep', 'reps')}`;
  return sets.join(' + ') + (kind === 'hold' ? ' s' : ' reps');
};

// WHY: the sets of one workout read "5 · 5 · 4", and holds add their unit once: "20 · 15 s".
const sets = ({ kind, sets = [] }: Logged): string =>
  sets.join(' · ') + (kind === 'hold' ? ' s' : '');

// WHY: the days of the Today screen, written as in "Wednesday, March 4". Noon keeps the date the
// same in every time zone.
const day = (iso: string, format: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat('en-US', format).format(new Date(iso + 'T12:00:00'));
const longDay = (iso: string): string =>
  day(iso, { weekday: 'long', day: 'numeric', month: 'long' });
// WHY: equal targets read "3 × 5", unequal ones list each set.
const targets = (list: readonly number[]): string =>
  list.every((n) => n === list[0])
    ? `${String(list.length)} × ${String(list[0])}`
    : list.join(' · ');

// WHY: a rest counts down as "1:30".
const clock = (seconds: number): string => {
  const s = Math.max(0, Math.ceil(seconds));
  const rest = s % 60;
  return `${String(Math.floor(s / 60))}:${rest < 10 ? '0' : ''}${String(rest)}`;
};
// WHY: a timed hold or warm-up item shows the 3, 2, 1 before it starts, then its seconds left.
const timer = ({ countdown, remaining }: Readonly<{ countdown: number; remaining: number }>) =>
  countdown ? String(countdown) : `${String(Math.max(0, Math.ceil(remaining)))} s`;
// WHY: a group of the workout reads "Pair 1 of 3", or "Core" for the trio.
const group = (name: string): string => (name === 'core' ? 'Core' : `Pair ${name.slice(1)} of 3`);
const amount = (kind: string, n: number): string =>
  kind === 'hold' ? `${String(n)} s` : `${String(n)} ${plural(n, 'rep', 'reps')}`;

export const en = {
  tabs: {
    label: 'Sections',
    today: 'Today',
    progress: 'Progress',
    settings: 'Settings',
  },
  exercise: {
    sets,
    level: (n: number, of: number) => `Level ${String(n)} of ${String(of)}`,
    needs: (equipment: string) => `Needs: ${equipment}`,
    targets,
    unit: ({ kind, perSide }: Readonly<{ kind: string; perSide: boolean }>) =>
      kind === 'hold' ? (perSide ? 's per side' : 's') : perSide ? 'per side' : 'reps',
  },
  sheet: {
    close: 'Close',
    howTo: 'How to',
    video: 'Video',
  },
  exerciseSheet: {
    about: (exercise: string, muscles: string) =>
      `${exercise}. Works ${muscles.charAt(0).toLowerCase() + muscles.slice(1)}.`,
    everyLevel: 'Form for every level',
    moreVideos: 'More videos on YouTube',
    wiki: 'Guide on the r/bodyweightfitness wiki',
    preview:
      'This is a preview of a future workout. Your level only changes when you finish workouts.',
    ladder: 'Progression ladder',
    locked:
      'You already did sets of this exercise today, so the level can only change in your next workout.',
    pickLevel: 'Tap a level to switch to it. Use it to adjust your starting point.',
    current: (level: string) => `${level} · now`,
    variation: 'Variation',
    records: 'Recent records',
    record: (date: string, logged: Logged & Readonly<{ name?: string | undefined }>) =>
      [date, logged.name ?? '', sets(logged)].join(' · '),
  },
  warmupSheet: {
    about: (amount: string, unit: string) => `Warm-up. ${amount} ${unit}.`,
  },
  video: {
    caption: (title: string, channel: string) => `${title} · ${channel}`,
    fallback: 'Video not loading? Open on YouTube',
    search: 'Search for a video on YouTube',
    options: 'Equipment options',
  },
  session: {
    length: (exercises: number, minutes: number | null) =>
      `${String(exercises)} ${plural(exercises, 'exercise', 'exercises')}` +
      (minutes ? ` · ${String(minutes)} min` : ''),
  },
  today: {
    title: 'Today',
    date: longDay,
    week: (n: number, goal: number) => `${String(n)} of ${String(goal)} this week`,
    weekLabel: (n: number, goal: number) => `${String(n)} of ${String(goal)} workouts this week`,
    hint: {
      done: 'You already trained today.',
      rest: 'You trained yesterday. The guide asks for at least one day between workouts.',
      go: 'Today is a full routine day.',
      off: 'Today is a skill, mobility or rest day. You can still train if you want.',
    },
    doneToday: 'Workout done today',
    doneMark: '✓',
    lastWorkout: (iso: string) =>
      `Last workout: ${day(iso, { weekday: 'short', day: 'numeric', month: 'short' })}`,
    start: 'Start workout',
    repeat: 'Repeat workout',
    resume: 'Continue workout',
    discard: 'Discard',
    dayPicker: 'Choose a day',
    pickToday: 'Today',
    day: (iso: string) => day(iso, { weekday: 'short', day: 'numeric' }),
    todaysWorkout: "Today's workout",
    nextWorkout: 'Next workout',
    plan: (exercises: number) =>
      `Warm-up and ${String(exercises)} ${plural(exercises, 'exercise', 'exercises')}, in this order. Tap one for the video or to change its level.`,
    previewDay: longDay,
    preview:
      'Preview. Targets assume you hit every target in the workouts before. They change if you miss.',
    warmup: 'Warm-up',
    items: (n: number) => `${String(n)} ${plural(n, 'item', 'items')}`,
    pair: (n: number, of: number) => `Pair ${String(n)} of ${String(of)}`,
    core: 'Core',
    rest: (seconds: number) => `3 sets, ${String(seconds)} s rest`,
    locked: 'Unlocks when you have the bar',
    meta: (exercise: string, level: string) => `${exercise} · ${level}`,
    amount: (count: string, unit: string) => `${count} ${unit}`,
    newLevel: 'New level',
    wasLevel: (name: string) => `was: ${name}`,
    wasTargets: (list: readonly number[]) => `was ${targets(list)}`,
    more: (kind: string, n: number) =>
      kind === 'hold' ? `+${String(n)} s` : `+${String(n)} ${plural(n, 'rep', 'reps')}`,
    changed: 'Changed',
    then: (name: string) => `then: ${name}`,
  },
  workout: {
    region: 'Workout in progress',
    leave: 'Leave workout',
    leaveMark: '×',
    progress: 'Workout progress',
    count: (done: number, total: number) => `${String(done)}/${String(total)}`,
    warmupItem: (n: number, of: number) => `Warm-up · Item ${String(n)} of ${String(of)}`,
    adjust: (seconds: number) => (seconds < 0 ? `−${String(-seconds)}` : `+${String(seconds)}`),
    adjustLabel: (seconds: number) =>
      seconds < 0 ? `Minus ${String(-seconds)} seconds` : `Plus ${String(seconds)} seconds`,
    timer,
    clock,
    pause: 'Pause',
    resume: 'Resume',
    done: 'Done',
    startTimer: 'Start timer',
    back: 'Back',
    skip: 'Skip',
    skipItem: 'Skip this item',
    skipAll: 'Skip all',
    skipWarmup: 'Skip warm-up',
    skipExercise: 'Skip exercise',
    finish: 'Finish',
    finishWorkout: 'Finish workout',
    howTo: 'How to',
    swap: {
      hint: 'No equipment? Swap it. Swaps are not from the guide.',
      label: 'Swap exercise',
      guide: 'Band or t-shirt',
    },
    set: (groupName: string, n: number) => `${group(groupName)} · Set ${String(n)} of 3`,
    target: ({ kind, perSide }: Readonly<{ kind: string; perSide: boolean }>) =>
      (kind === 'hold' ? 'seconds' : 'reps') + (perSide ? ' per side' : '') + ' target',
    sides: 'Sides',
    right: 'Right side',
    left: 'Left side',
    hit: 'Hit target',
    miss: 'Missed',
    stopMissed: 'Stop, missed',
    upNext: 'Rest · Up next',
    rest: 'Rest',
    next: (
      n: number,
      { kind, perSide, target }: Readonly<{ kind: string; perSide: boolean; target: number }>
    ) => `Set ${String(n)} of 3 · target ${amount(kind, target)}${perSide ? ' per side' : ''}`,
    restMore: '+ 15 s',
    skipped: (exercise: string) => `${exercise} skipped today`,
    complete: 'Workout complete',
    length: (minutes: number, exercises: number) =>
      `${String(minutes)} min · ${String(exercises)} ${plural(exercises, 'exercise', 'exercises')}`,
    levelUp: (from: string, to: string) => `Level up: ${from} → ${to}. Next time, start at 3 × 5.`,
    noSets: 'No sets logged.',
    // WHY: under each exercise of the summary: "Target 3 × 7 · Missed 2 of 3".
    summaryLine: (kind: string, list: readonly number[], missed: number) =>
      `Target ${targets(list)}${kind === 'hold' ? ' s' : ''} · ${
        missed ? `Missed ${String(missed)} of ${String(list.length)}` : 'All hit'
      }`,
    setsLabel: (exercise: string, outcomes: readonly string[]) =>
      `${exercise}: ${outcomes.map((o, i) => `set ${String(i + 1)} ${o}`).join(', ')}`,
    close: 'Close',
    leaveAsk: {
      ask: 'Leave workout?',
      askText: (logged: boolean) =>
        logged
          ? 'You can save what you did or continue later where you stopped.'
          : 'You have not logged any set yet.',
      stay: 'Continue workout',
      save: 'Save and finish',
      leave: (logged: boolean) => (logged ? 'Leave and continue later' : 'Leave workout'),
      discard: 'Discard workout',
    },
  },
  settings: {
    title: 'Settings',
    sync: {
      loading: 'Loading…',
      file: 'Saved to the file data/treino.json on this computer.',
      'file-error': 'Could not save to the file. Your data stays in this browser.',
      local: 'No server file here: your data stays only in this browser.',
    },
    hasBar: {
      label: 'I have a pull-up bar',
      hint: 'Adds the pull-up and the full Pair 1 to your workout.',
      on: 'Pull-up added to your workout',
      off: 'Pull-up left out of your workout',
    },
    hasDip: {
      label: 'I have a safe dip setup',
      hint: 'Parallel bars, sturdy chairs or a counter corner. Adds the dip to your workout.',
      on: 'Dip added to your workout',
      off: 'Dip left out of your workout',
    },
    hasRings: {
      label: 'I have gymnastic rings',
      hint: 'Without rings, the anti-extension stays on the plank. With rings, it moves on to the ring ab rollouts.',
      on: 'Rings on: the ring ab rollouts come after the plank',
      off: 'Rings off: the anti-extension stays on the plank',
    },
    hasAnchor: {
      label: 'I have a band and a place to anchor my feet',
      hint: 'Without them, the hinge stays on the single leg deadlift. With them, it moves on to the nordic curls.',
      on: 'Band on: the nordic curls come after the single leg deadlift',
      off: 'Band off: the hinge stays on the single leg deadlift',
    },
    restMain: {
      label: 'Rest for strength',
      hint: 'Between sets of the pairs',
      decrease: 'Decrease rest for strength',
      increase: 'Increase rest for strength',
    },
    restCore: {
      label: 'Rest for core',
      hint: 'Between sets of the triplet',
      decrease: 'Decrease rest for core',
      increase: 'Increase rest for core',
    },
    seconds: (n: number) => `${String(n)} s`,
    less: '−',
    more: '+',
    sound: {
      label: 'Sound',
      hint: 'Beeps for the countdown and the end of each set',
      test: 'Test sound',
      state: (state: string) => `Sound is ${state}. You should hear a chime.`,
      none: 'This browser has no sound support.',
    },
    core: {
      title: 'Core exercises',
      hint: 'The default paths use only your body and a sturdy support. Switch if you have a band, rings or a bar.',
    },
    backup: {
      title: 'Backup',
      hint: 'Copy the text below and keep it wherever you like. To restore, paste a backup into the box and tap Import.',
      box: 'Backup data',
      copy: 'Copy',
      import: 'Import',
      copied: 'Backup copied',
      copyByHand: 'Text selected, copy it manually',
      imported: (n: number) => `${workouts(n)} imported`,
      invalid: 'Invalid backup. Paste the full text.',
    },
    startOver: {
      title: 'Start over',
      hint: "Deletes your workouts and sets the levels back to the plan's starting point.",
      button: 'Delete everything',
      ask: 'Delete everything?',
      askText:
        'Your workout history is deleted and the levels go back to the start. This cannot be undone.',
      confirm: 'Delete everything',
      cancel: 'Cancel',
      done: 'Everything deleted',
    },
  },
  progress: {
    title: 'Progress',
    sections: 'Progress sections',
    overview: 'Overview',
    history: 'History',
    workouts: (n: number) => plural(n, 'workout', 'workouts'),
    streak: 'week streak',
    levelUps: (n: number) => plural(n, 'level up', 'level ups'),
    thisWeek: 'This week',
    earlierWeeks: 'Earlier weeks',
    weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    day: {
      done: 'workout done',
      future: 'not yet',
      today: 'no workout yet',
      past: 'no workout',
      label: (weekday: string, date: string, what: string) => `${weekday} ${date}: ${what}`,
    },
    weekCount: (n: number, goal: number) => `${String(n)}/${String(goal)}`,
    goalMet: ' ✓',
    done: '✓',
    goalReached: 'Weekly goal reached',
    goalLeft: (n: number) => `${String(n)} more to reach the weekly goal`,
    eachExercise: 'Each exercise',
    chartHint:
      'Each bar is a workout: total reps (seconds on holds). Orange marks the workout where you moved up a level.',
    waiting: 'Waiting for the equipment.',
    noRecords: 'No records yet. Do a workout to see your progress.',
    chart: (exercise: string) => `Total per workout for ${exercise}`,
    caption: (
      date: string,
      logged: Logged & Readonly<{ name?: string | undefined; promotedTo?: string | undefined }>
    ) =>
      [
        date,
        logged.name ?? '',
        total(logged),
        ...(logged.promotedTo ? [`moved up to ${logged.promotedTo}`] : []),
      ].join(' · '),
    noWorkouts: 'Workouts you finish show up here.',
    levelUp: 'level up',
    delete: {
      button: 'Delete this workout',
      ask: 'Delete this workout?',
      askText: (keptLevelUps: boolean) =>
        'It is removed from your history and the next targets are recalculated.' +
        (keptLevelUps ? ' Level-ups it caused stay.' : '') +
        ' This cannot be undone.',
      confirm: 'Delete workout',
      cancel: 'Cancel',
      done: 'Workout deleted',
    },
  },
};

export type Dictionary = typeof en;
