import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { ExerciseSheet } from '../exercises/ui.ts';
import type { ExerciseSheetShell } from '../exercises/ui.ts';
import { WarmupSheet } from '../programs/ui.ts';
import { levelLocked } from '../workout/index.ts';
import { recentRecords } from '../history/index.ts';
import { Sheet, useText } from '../shared/ui.ts';
import { useAppState } from './AppStore.tsx';
import type { Ask, OpenSheet } from './store.ts';

// WHY: what the sheets ask of the app shell: picking a level or a variation of an exercise,
// closing the sheet and running the answer of a confirmation.
export interface SheetShell extends ExerciseSheetShell {
  readonly startOver: () => void;
  readonly deleteSession: (id: string) => void;
  readonly finishWorkout: () => void;
  readonly leaveWorkout: () => void;
  readonly discardWorkout: () => void;
}
type ExerciseOpen = Extract<OpenSheet, { kind: 'exercise' }>;

// WHY: the shell decides where a level picked here goes. The ladder locks once sets of the exercise
// were done in the workout the sheet was opened from.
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
  const records = useMemo(() => recentRecords(data, slot), [data, slot]);
  return (
    <ExerciseSheet
      state={data}
      slot={slot}
      previewId={sheet.lvlId}
      inWorkout={inWorkout}
      locked={inWorkout && workout ? levelLocked(workout, slot) : false}
      records={records}
      shell={shell}
    />
  );
};

const Choice = ({
  className = 'btn ',
  onClick,
  children,
}: {
  readonly className?: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) => (
  <button className={className} onClick={onClick}>
    {children}
  </button>
);

const Confirm = ({
  title,
  text,
  onClose,
  children,
}: {
  readonly title: string;
  readonly text: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}) => (
  <Sheet label={title} onClose={onClose}>
    <h2>{title}</h2>
    <p className="muted" style={{ marginTop: 8 }}>
      {text}
    </p>
    <div style={{ marginTop: 18, display: 'grid', gap: 10 }}>{children}</div>
  </Sheet>
);

// WHY: each question of a confirmation with its answers. The first answer does what was asked,
// and the ghost ones leave it undone.
const ConfirmSheet = ({ ask, shell }: { readonly ask: Ask; readonly shell: SheetShell }) => {
  const text = useText();
  switch (ask.kind) {
    case 'startOver': {
      const words = text.settings.startOver;
      return (
        <Confirm title={words.ask} text={words.askText} onClose={shell.close}>
          <Choice onClick={shell.startOver}>{words.confirm}</Choice>
          <Choice className="btn ghost" onClick={shell.close}>
            {words.cancel}
          </Choice>
        </Confirm>
      );
    }
    case 'deleteSession': {
      const words = text.progress.delete;
      return (
        <Confirm title={words.ask} text={words.askText(ask.keptLevelUps)} onClose={shell.close}>
          <Choice
            onClick={() => {
              shell.deleteSession(ask.id);
            }}
          >
            {words.confirm}
          </Choice>
          <Choice className="btn ghost" onClick={shell.close}>
            {words.cancel}
          </Choice>
        </Confirm>
      );
    }
    case 'leaveWorkout': {
      const words = text.workout.leaveAsk;
      return (
        <Confirm title={words.ask} text={words.askText(ask.logged)} onClose={shell.close}>
          <Choice className="btn tape" onClick={shell.close}>
            {words.stay}
          </Choice>
          {ask.logged ? (
            <Choice className="btn ghost" onClick={shell.finishWorkout}>
              {words.save}
            </Choice>
          ) : null}
          <Choice className="btn ghost" onClick={shell.leaveWorkout}>
            {words.leave(ask.logged)}
          </Choice>
          <Choice className="btn ghost" onClick={shell.discardWorkout}>
            {words.discard}
          </Choice>
        </Confirm>
      );
    }
  }
};

const OneSheet = ({ sheet, shell }: { readonly sheet: OpenSheet; readonly shell: SheetShell }) => {
  switch (sheet.kind) {
    case 'exercise':
      return <ExerciseSheetScreen sheet={sheet} shell={shell} />;
    case 'warm':
      return <WarmupSheet item={sheet.item} onClose={shell.close} />;
    case 'confirm':
      return <ConfirmSheet ask={sheet.ask} shell={shell} />;
  }
};

// WHY: the sheet the store holds, over the screen and the workout.
export const Sheets = ({ shell }: { readonly shell: SheetShell }) => {
  const { sheet } = useAppState();
  return sheet ? <OneSheet sheet={sheet} shell={shell} /> : null;
};
