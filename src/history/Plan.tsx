import type { ReactNode } from 'react';
import { SLOTS, currentLevel, ladderOf, namesItsExercise } from '../exercises/index.ts';
import { Equipment, LevelBars } from '../exercises/ui.ts';
import type { Level, Slot } from '../exercises/index.ts';
import { prescribe } from '../progression/index.ts';
import { CORE, PAIRS, isActive, warmupItems } from '../programs/index.ts';
import type { WarmupStep } from '../programs/index.ts';
import { useText } from '../shared/ui.ts';
import type { ProjectedItem, ProjectedWorkout } from './projection.ts';
import type { State } from './sessions.ts';

// WHY: tapping an exercise or a warm-up item opens its sheet, which the app shell draws.
export interface PlanShell {
  readonly openExercise: (slot: Slot, levelId?: string) => void;
  readonly openWarmup: (id: string) => void;
}
type Data = Readonly<State>;
type Previous = NonNullable<ProjectedItem['prev']>;

const Group = ({
  title,
  sub,
  children,
}: {
  readonly title: string;
  readonly sub: string;
  readonly children: ReactNode;
}) => (
  <section className="plan-grp">
    <div className="grp">
      <h3>{title}</h3>
      <span className="muted small">{sub}</span>
    </div>
    <div className="ex-list">{children}</div>
  </section>
);

const Target = ({
  level,
  targets,
}: {
  readonly level: Level;
  readonly targets: readonly number[];
}) => {
  const words = useText().exercise;
  return (
    <div className="ex-target num">
      {words.targets(targets)}
      <small>{words.unit(level)}</small>
    </div>
  );
};

// WHY: the meta line names the exercise only when the level's name does not already say it.
const Meta = ({
  data,
  slot,
  levelIdx,
}: {
  readonly data: Data;
  readonly slot: Slot;
  readonly levelIdx: number;
}) => {
  const text = useText();
  const ladder = ladderOf(data, slot);
  const level = text.exercise.level(levelIdx + 1, ladder.length);
  return (
    <div className="ex-meta">
      {namesItsExercise(slot, ladder[levelIdx]?.name ?? '')
        ? level
        : text.today.meta(SLOTS[slot].label, level)}
    </div>
  );
};

const ExerciseRow = ({
  data,
  slot,
  shell,
}: {
  readonly data: Data;
  readonly slot: Slot;
  readonly shell: PlanShell;
}) => {
  const words = useText().today;
  const open = () => {
    shell.openExercise(slot);
  };
  if (!isActive(data, slot))
    return (
      <button className="ex off" onClick={open}>
        <div className="ex-top">
          <div>
            <div className="ex-name">{SLOTS[slot].label}</div>
            <div className="ex-meta">{words.locked}</div>
          </div>
        </div>
        <LevelBars state={data} slot={slot} />
      </button>
    );
  const { level, targets } = prescribe(data, slot);
  return (
    <button className="ex" onClick={open}>
      <div className="ex-top">
        <div>
          <div className="ex-name">{level.name}</div>
          <Meta data={data} slot={slot} levelIdx={data.levels[slot].idx} />
          <Equipment equip={level.equip} />
        </div>
        <Target level={level} targets={targets} />
      </div>
      <LevelBars state={data} slot={slot} />
    </button>
  );
};

// WHY: a future workout marks what changed since the one before: a new level, or targets that
// went up by some reps or seconds.
const Change = ({ level, item }: { readonly level: Level; readonly item: ProjectedItem }) => {
  const words = useText().today;
  if (item.change === 'level') return <span className="chg">{words.newLevel}</span>;
  const added = item.added ?? 0;
  return <span className="chg">{added > 0 ? words.more(level.kind, added) : words.changed}</span>;
};
const Was = ({
  change,
  prev,
}: {
  readonly change: 'level' | 'targets';
  readonly prev: Previous;
}) => {
  const words = useText().today;
  return (
    <div className="chg-was">
      {change === 'level' ? words.wasLevel(prev.name) : words.wasTargets(prev.targets)}
    </div>
  );
};

const PreviewRow = ({
  data,
  item,
  shell,
}: {
  readonly data: Data;
  readonly item: ProjectedItem;
  readonly shell: PlanShell;
}) => {
  const words = useText().today;
  const level = ladderOf(data, item.slot)[item.levelIdx] ?? currentLevel(data, item.slot);
  const { change, prev } = item;
  const changed = change && prev ? { change, prev } : null;
  return (
    <button
      className={'ex' + (changed ? ' changed' : '')}
      onClick={() => {
        shell.openExercise(item.slot, item.levelId);
      }}
    >
      <div className="ex-top">
        <div>
          <div className="ex-name">
            {item.name}
            {changed ? <Change level={level} item={item} /> : null}
            {item.promotedTo ? <span className="up-tag">{words.then(item.promotedTo)}</span> : null}
          </div>
          <Meta data={data} slot={item.slot} levelIdx={item.levelIdx} />
          {changed ? <Was change={changed.change} prev={changed.prev} /> : null}
          <Equipment equip={level.equip} />
        </div>
        <Target level={level} targets={item.targets} />
      </div>
    </button>
  );
};

const WarmupRow = ({ item, shell }: { readonly item: WarmupStep; readonly shell: PlanShell }) => {
  const words = useText().today;
  return (
    <button
      className="ex"
      onClick={() => {
        shell.openWarmup(item.id);
      }}
    >
      <div className="ex-name">{item.name}</div>
      <div className="ex-meta">{words.amount(item.n, item.unit)}</div>
      <Equipment equip={item.equip} />
    </button>
  );
};

// WHY: the warm-up, the three pairs and the core trio, in workout order. `row` draws each exercise
// as today's or as a preview of a future day.
const Groups = ({
  data,
  warmup,
  row,
  shell,
}: {
  readonly data: Data;
  readonly warmup: readonly WarmupStep[];
  readonly row: (slot: Slot) => ReactNode;
  readonly shell: PlanShell;
}) => {
  const words = useText().today;
  return (
    <>
      <Group title={words.warmup} sub={words.items(warmup.length)}>
        {warmup.map((item) => (
          <WarmupRow key={item.id} item={item} shell={shell} />
        ))}
      </Group>
      {PAIRS.map((pair, i) => (
        <Group
          key={pair.join()}
          title={words.pair(i + 1, PAIRS.length)}
          sub={words.rest(data.settings.restMain)}
        >
          {pair.map(row)}
        </Group>
      ))}
      <Group title={words.core} sub={words.rest(data.settings.restCore)}>
        {CORE.map(row)}
      </Group>
    </>
  );
};

// WHY: the plan of today, or of the picked future day with what changes on it. An exercise the
// future day leaves out, such as one waiting for equipment, shows as today.
export const Plan = ({
  data,
  preview,
  shell,
}: {
  readonly data: Data;
  readonly preview: ProjectedWorkout | undefined;
  readonly shell: PlanShell;
}) => {
  const exerciseRow = (slot: Slot) => (
    <ExerciseRow key={slot} data={data} slot={slot} shell={shell} />
  );
  if (!preview)
    return <Groups data={data} warmup={warmupItems(data)} row={exerciseRow} shell={shell} />;
  const previewRow = (slot: Slot) => {
    const item = preview.items.find((it) => it.slot === slot);
    return item ? (
      <PreviewRow key={slot} data={data} item={item} shell={shell} />
    ) : (
      exerciseRow(slot)
    );
  };
  return <Groups data={data} warmup={preview.warm} row={previewRow} shell={shell} />;
};
