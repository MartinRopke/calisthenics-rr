// WHY: every text the React screens show comes from here, so a second language is one more object
// of the same type, and a missing key in it is a compile error.
const workouts = (n: number): string => `${String(n)} ${n === 1 ? 'workout' : 'workouts'}`;

export const en = {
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
};

export type Dictionary = typeof en;
