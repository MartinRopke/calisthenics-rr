import { useEffect, useMemo } from 'react';
import { ExerciseSheet } from '../exercises/index.ts';
import type { ExerciseSheetShell } from '../exercises/index.ts';
import { prescribe } from '../progression/index.ts';
import { WarmupSheet } from '../programs/index.ts';
import type { WorkoutEvent } from '../workout/index.ts';
import { pickLevel, pickPath, recentRecords, todayProjection } from '../history/index.ts';
import { Sheet, isoDate } from '../shared/index.ts';
import { useAppState } from './AppStore.tsx';
import type { ConfirmButton, History, OpenSheet } from './store.ts';

// WHY: what the sheets ask of app.js: saving a change to the history, passing an event to the
// workout in progress, closing the sheet and running the button of a confirmation, whose handlers
// still live in app.js.
export interface SheetShell {
  readonly change: (change: (data: History) => History) => History;
  readonly send: (event: WorkoutEvent) => void;
  readonly close: () => void;
  readonly confirm: (button: ConfirmButton) => void;
}
type ExerciseOpen = Extract<OpenSheet, { kind: 'exercise' }>;

// WHY: the level of an exercise changes in the history, and during a workout the workout in
// progress takes the new level and its targets as well. The ladder locks once sets of the exercise
// were done in the workout.
const ExerciseSheetScreen = ({
  sheet,
  shell,
}: {
  readonly sheet: ExerciseOpen;
  readonly shell: SheetShell;
}) => {
  const { data, workout } = useAppState();
  const slot = sheet.slot;
  const inWorkout = sheet.ctx === 'workout';
  const running = Boolean(workout);
  const locked = inWorkout && Boolean(workout?.logged[slot]?.sets.length);
  const records = useMemo(() => recentRecords(data, slot), [data, slot]);
  const sheetShell = useMemo<ExerciseSheetShell>(
    () => ({
      pickLevel: (picked, idx) => {
        const changed = shell.change((d) => pickLevel(d, picked, idx));
        if (!inWorkout || !running) return;
        const { level, targets } = prescribe(changed, picked);
        shell.send({ type: 'changeLevel', slot: picked, idx, prescription: { level, targets } });
      },
      pickPath: (picked, path) => {
        shell.change((d) => pickPath(d, picked, path));
      },
      close: shell.close,
    }),
    [shell, inWorkout, running]
  );
  return (
    <ExerciseSheet
      state={data}
      slot={slot}
      previewId={sheet.lvlId}
      inWorkout={inWorkout}
      locked={locked}
      records={records}
      shell={sheetShell}
    />
  );
};

// WHY: a future day picked on Today shows the warm-up of that day.
const WarmupSheetScreen = ({ id, shell }: { readonly id: string; readonly shell: SheetShell }) => {
  const { data, dayIdx } = useAppState();
  const item = todayProjection(data, isoDate(), dayIdx).warmup.find((w) => w.id === id);
  return item ? <WarmupSheet item={item} onClose={shell.close} /> : null;
};

const ConfirmSheet = ({
  sheet,
  shell,
}: {
  readonly sheet: Extract<OpenSheet, { kind: 'confirm' }>;
  readonly shell: SheetShell;
}) => (
  <Sheet label={sheet.title} onClose={shell.close}>
    <h2>{sheet.title}</h2>
    <p className="muted" style={{ marginTop: 8 }}>
      {sheet.text}
    </p>
    <div style={{ marginTop: 18, display: 'grid', gap: 10 }}>
      {sheet.buttons.map((b) => (
        <button
          key={b.label}
          className={'btn ' + (b.cls ?? '')}
          onClick={() => {
            shell.confirm(b);
          }}
        >
          {b.label}
        </button>
      ))}
    </div>
  </Sheet>
);

const OneSheet = ({ sheet, shell }: { readonly sheet: OpenSheet; readonly shell: SheetShell }) => {
  switch (sheet.kind) {
    case 'exercise':
      return <ExerciseSheetScreen sheet={sheet} shell={shell} />;
    case 'warm':
      return <WarmupSheetScreen id={sheet.id} shell={shell} />;
    case 'confirm':
      return <ConfirmSheet sheet={sheet} shell={shell} />;
  }
};

const lockPage = (on: boolean) => {
  document.documentElement.classList.toggle('no-scroll', on);
  document.body.classList.toggle('no-scroll', on);
};

// WHY: the sheet the store holds, over the screen and the workout. The page under it does not
// scroll while a sheet or a workout is open.
export const Sheets = ({ shell }: { readonly shell: SheetShell }) => {
  const { sheet, workout } = useAppState();
  const locked = Boolean(sheet) || Boolean(workout);
  useEffect(() => {
    lockPage(locked);
    return () => {
      lockPage(false);
    };
  }, [locked]);
  return sheet ? <OneSheet sheet={sheet} shell={shell} /> : null;
};
