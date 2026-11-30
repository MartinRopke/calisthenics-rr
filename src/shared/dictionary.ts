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

export const en = {
  exercise: {
    sets: ({ kind, sets = [] }: Logged) => sets.join(' · ') + (kind === 'hold' ? ' s' : ''),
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
    level: (n: number, of: number) => `Level ${String(n)} of ${String(of)}`,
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
    sessionLength: (exercises: number, minutes: number | null) =>
      `${String(exercises)} ${plural(exercises, 'exercise', 'exercises')}` +
      (minutes ? ` · ${String(minutes)} min` : ''),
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
