import { memo } from 'react';
import { shortDate } from '../shared/index.ts';
import { Sheet, SheetClose, useText } from '../shared/ui.ts';
import { LADDERS, SLOTS, WIKI_BASE, ytUrl } from './catalog.ts';
import type { Ladder, Level, Slot, SlotInfo } from './catalog.ts';
import { Equipment } from './Equipment.tsx';
import { ladderOf } from './levels.ts';
import type { LevelsState } from './levels.ts';
import { VideoChoice } from './Video.tsx';

// WHY: what the sheet asks of the app shell, which changes the level in the history (and in the workout
// in progress) and closes the sheet.
export interface ExerciseSheetShell {
  readonly pickLevel: (slot: Slot, idx: number) => void;
  readonly pickPath: (slot: Slot, path: string) => void;
  readonly close: () => void;
}
// WHY: one workout's sets of the exercise, newest first, as the history keeps them.
export type ExerciseRecord = Readonly<{
  date: string;
  name?: string | undefined;
  kind?: string | undefined;
  sets?: readonly (number | null)[] | undefined;
}>;

const slots: Readonly<Record<Slot, SlotInfo>> = SLOTS;
const ladders: Readonly<Record<Slot, Ladder>> = LADDERS;

const Bullets = ({ items }: { readonly items: readonly string[] }) => (
  <ul className="bul">
    {items.map((c) => (
      <li key={c}>{c}</li>
    ))}
  </ul>
);

// WHY: the level's own cues, then the form of every level. A level without cues shows only the
// latter.
const Cues = ({
  level,
  general,
}: {
  readonly level: Level;
  readonly general: readonly string[];
}) => {
  const words = useText().exerciseSheet;
  if (!level.cues.length) return <Bullets items={general} />;
  return (
    <>
      <Bullets items={level.cues} />
      {general.length ? (
        <>
          <h3>{words.everyLevel}</h3>
          <Bullets items={general} />
        </>
      ) : null}
    </>
  );
};

const LevelLadder = ({
  levels,
  slot,
  current,
  locked,
  shell,
}: {
  readonly levels: readonly Level[];
  readonly slot: Slot;
  readonly current: number;
  readonly locked: boolean;
  readonly shell: ExerciseSheetShell;
}) => {
  const words = useText().exerciseSheet;
  return (
    <>
      <h3>{words.ladder}</h3>
      <p className="muted small" style={{ marginBottom: 6 }}>
        {locked ? words.locked : words.pickLevel}
      </p>
      <div className="ladder" role="group" aria-label={words.ladder}>
        {levels.map((l, i) => (
          <button
            key={l.id}
            className={
              (i < current ? 'done' : i === current ? 'cur' : '') +
              (locked && i !== current ? ' lock' : '')
            }
            disabled={locked}
            onClick={() => {
              shell.pickLevel(slot, i);
            }}
          >
            <span className="mark"></span>
            <span>{i === current ? words.current(l.name) : l.name}</span>
          </button>
        ))}
      </div>
    </>
  );
};

const Variations = ({
  slot,
  path,
  shell,
}: {
  readonly slot: Slot;
  readonly path: string;
  readonly shell: ExerciseSheetShell;
}) => {
  const words = useText().exerciseSheet;
  const paths = Object.entries(ladders[slot].paths);
  if (paths.length < 2) return null;
  return (
    <>
      <h3>{words.variation}</h3>
      <div className="pathsel" role="group" aria-label={words.variation}>
        {paths.map(([key, p]) => (
          <button
            key={key}
            aria-pressed={key === path}
            onClick={() => {
              shell.pickPath(slot, key);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
    </>
  );
};

const Records = ({ records }: { readonly records: readonly ExerciseRecord[] }) => {
  const words = useText().exerciseSheet;
  if (!records.length) return null;
  return (
    <>
      <h3>{words.records}</h3>
      <ul className="bul">
        {records.map((r, i) => (
          <li key={String(i) + r.date}>{words.record(shortDate(r.date), r)}</li>
        ))}
      </ul>
    </>
  );
};

// WHY: the sheet of one exercise: how to do the current level (or the level a future day
// previews), its video, and the ladder to switch levels. During a workout the variation stays
// fixed, and the ladder locks once sets of the exercise were done.
const ExerciseSheetPage = ({
  state,
  slot,
  previewId,
  inWorkout,
  locked,
  records,
  shell,
}: {
  readonly state: LevelsState;
  readonly slot: Slot;
  readonly previewId: string;
  readonly inWorkout: boolean;
  readonly locked: boolean;
  readonly records: readonly ExerciseRecord[];
  readonly shell: ExerciseSheetShell;
}) => {
  const text = useText();
  const words = text.exerciseSheet;
  const info = slots[slot];
  const levels = ladderOf(state, slot);
  const previewIdx = previewId ? levels.findIndex((l) => l.id === previewId) : -1;
  const current = previewIdx >= 0 ? previewIdx : state.levels[slot].idx;
  const level = levels[current] ?? levels[0];
  const close = () => {
    shell.close();
  };
  return (
    <Sheet label={level.name} onClose={close}>
      <h2>{level.name}</h2>
      <p className="muted" style={{ marginTop: 6 }}>
        {words.about(info.label, info.muscles)}
      </p>
      <Equipment equip={level.equip} chip />
      <h3>{text.sheet.howTo}</h3>
      <Cues level={level} general={info.general} />
      {level.note ? <div className="note">{level.note}</div> : null}
      <h3>{text.sheet.video}</h3>
      <VideoChoice key={level.id} level={level} />
      <div className="links">
        <a href={ytUrl(level.q + ' tutorial')} target="_blank" rel="noopener">
          {words.moreVideos}
        </a>
        <a href={WIKI_BASE + info.wiki} target="_blank" rel="noopener">
          {words.wiki}
        </a>
      </div>
      {previewId ? (
        <p className="muted small" style={{ marginTop: 14 }}>
          {words.preview}
        </p>
      ) : (
        <>
          <LevelLadder
            levels={levels}
            slot={slot}
            current={current}
            locked={locked}
            shell={shell}
          />
          {inWorkout ? null : (
            <Variations slot={slot} path={state.levels[slot].path} shell={shell} />
          )}
          <Records records={records} />
        </>
      )}
      <SheetClose onClose={close} />
    </Sheet>
  );
};
export const ExerciseSheet = memo(ExerciseSheetPage);
