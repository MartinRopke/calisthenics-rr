import { memo } from 'react';
import type { ReactNode } from 'react';
import { Equipment, LevelBars, SLOTS, currentLevel, ladderOf } from '../exercises/index.ts';
import type { Level, Slot } from '../exercises/index.ts';
import { prescribe } from '../progression/index.ts';
import {
  CORE,
  PAIRS,
  SLOT_ORDER,
  WEEK_GOAL,
  isActive,
  scheduleHint,
  warmupItems,
} from '../programs/index.ts';
import type { WarmupStep } from '../programs/index.ts';
import { useText } from '../shared/index.ts';
import { todayProjection } from './projection.ts';
import type { ProjectedItem } from './projection.ts';
import { sessionMinutes } from './sessions.ts';
import type { State } from './sessions.ts';
import { weeklyCounts } from './weeks.ts';

// WHY: starting a workout, the sheets and the picked day belong to app.js and the app store, so the
// screen asks the shell for each.
export interface TodayShell {
  readonly start: () => void;
  readonly resume: () => void;
  readonly discardDraft: () => void;
  readonly pickDay: (dayIdx: number) => void;
  readonly openExercise: (slot: Slot, levelId?: string) => void;
  readonly openWarmup: (id: string) => void;
}
interface Props {
  readonly data: Readonly<State>;
  readonly today: string;
  readonly dayIdx: number;
  readonly hasDraft: boolean;
  readonly shell: TodayShell;
}
type Data = Props['data'];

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
const Meta = ({ data, slot, levelIdx }: { data: Data; slot: Slot; levelIdx: number }) => {
  const text = useText();
  const label = SLOTS[slot].label;
  const name = ladderOf(data, slot)[levelIdx]?.name ?? '';
  const level = text.exercise.level(levelIdx + 1, ladderOf(data, slot).length);
  return (
    <div className="ex-meta">
      {label.toLowerCase() === name.toLowerCase() ? level : text.today.meta(label, level)}
    </div>
  );
};

const ExerciseRow = ({ data, slot, shell }: { data: Data; slot: Slot; shell: TodayShell }) => {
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
const Change = ({ level, item }: { level: Level; item: ProjectedItem }) => {
  const words = useText().today;
  const { change, prev } = item;
  if (!change || !prev) return null;
  if (change === 'level') return <span className="chg">{words.newLevel}</span>;
  const more = (item.targets[0] ?? 0) - (prev.targets[0] ?? 0);
  return <span className="chg">{more > 0 ? words.more(level.kind, more) : words.changed}</span>;
};
const Was = ({ item }: { item: ProjectedItem }) => {
  const words = useText().today;
  const { change, prev } = item;
  if (!change || !prev) return null;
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
  data: Data;
  item: ProjectedItem;
  shell: TodayShell;
}) => {
  const words = useText().today;
  const level = ladderOf(data, item.slot)[item.levelIdx] ?? currentLevel(data, item.slot);
  return (
    <button
      className={'ex' + (item.change ? ' changed' : '')}
      onClick={() => {
        shell.openExercise(item.slot, item.levelId);
      }}
    >
      <div className="ex-top">
        <div>
          <div className="ex-name">
            {item.name}
            <Change level={level} item={item} />
            {item.promotedTo ? <span className="up-tag">{words.then(item.promotedTo)}</span> : null}
          </div>
          <Meta data={data} slot={item.slot} levelIdx={item.levelIdx} />
          <Was item={item} />
          <Equipment equip={level.equip} />
        </div>
        <Target level={level} targets={item.targets} />
      </div>
    </button>
  );
};

const WarmupRow = ({ item, shell }: { item: WarmupStep; shell: TodayShell }) => {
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
const Plan = ({
  data,
  warmup,
  row,
  shell,
}: {
  data: Data;
  warmup: readonly WarmupStep[];
  row: (slot: Slot) => ReactNode;
  shell: TodayShell;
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

const Week = ({ data, today }: { data: Data; today: string }) => {
  const words = useText().today;
  const done = weeklyCounts(data.sessions, 1, today)[0]?.n ?? 0;
  return (
    <div className="week" aria-label={words.weekLabel(done, WEEK_GOAL)}>
      <span className="pips" aria-hidden="true">
        {Array.from({ length: WEEK_GOAL }, (_, i) => (
          <span key={i} className={'pip ' + (i < done ? 'on' : '')}></span>
        ))}
      </span>
      <span className="muted small">{words.week(done, WEEK_GOAL)}</span>
    </div>
  );
};

// WHY: a workout left to continue later is offered before anything else. Otherwise a workout done
// today shows as done, with the choice to repeat it.
const Hero = ({ data, today, hasDraft, shell }: Omit<Props, 'dayIdx'>) => {
  const text = useText();
  const words = text.today;
  const doneToday = data.sessions.findLast((s) => s.date === today);
  const last = data.sessions.at(-1);
  const hint = <p className="hero-text">{words.hint[scheduleHint(data.sessions, today)]}</p>;
  const start = () => {
    shell.start();
  };
  return (
    <div className="hero">
      {hasDraft ? (
        <>
          {hint}
          <div className="btn-row">
            <button className="btn tape" onClick={shell.resume}>
              {words.resume}
            </button>
            <button className="btn ghost" onClick={shell.discardDraft}>
              {words.discard}
            </button>
          </div>
        </>
      ) : doneToday ? (
        <>
          <div className="done-card">
            <span className="done-ico" aria-hidden="true">
              {words.doneMark}
            </span>
            <div>
              <b>{words.doneToday}</b>
              <p className="muted">
                {text.session.length(
                  Object.keys(doneToday.entries ?? {}).length,
                  sessionMinutes(doneToday)
                )}
              </p>
            </div>
          </div>
          <button className="btn ghost" onClick={start}>
            {words.repeat}
          </button>
        </>
      ) : (
        <>
          {hint}
          <button className="btn tape" onClick={start}>
            {words.start}
          </button>
        </>
      )}
      {last ? <p className="muted small hero-last">{words.lastWorkout(last.date)}</p> : null}
    </div>
  );
};

const DayPicker = ({
  days,
  picked,
  shell,
}: {
  days: readonly string[];
  picked: number;
  shell: TodayShell;
}) => {
  const words = useText().today;
  return (
    <div className="daysel" role="group" aria-label={words.days}>
      {[words.today, ...days.map(words.day)].map((label, i) => (
        <button
          key={label}
          aria-pressed={picked === i}
          onClick={() => {
            shell.pickDay(i);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
};

const TodayPage = ({ data, today, dayIdx, hasDraft, shell }: Props) => {
  const words = useText().today;
  const { doneToday, proj } = todayProjection(data, today);
  // WHY: a picked day past the end of the week's plan shows today again.
  const preview = dayIdx > proj.length ? undefined : proj[dayIdx - 1];
  const active = SLOT_ORDER.filter((slot) => isActive(data, slot)).length;
  const exerciseRow = (slot: Slot) => (
    <ExerciseRow key={slot} data={data} slot={slot} shell={shell} />
  );
  const previewRow = (slot: Slot) => {
    const item = preview?.items.find((it) => it.slot === slot);
    return item ? (
      <PreviewRow key={slot} data={data} item={item} shell={shell} />
    ) : (
      exerciseRow(slot)
    );
  };
  return (
    <div className="wrap">
      <div className="page-head head-row">
        <div>
          <h1>{words.title}</h1>
          <p className="date">{words.date(today)}</p>
        </div>
        <Week data={data} today={today} />
      </div>
      <Hero data={data} today={today} hasDraft={hasDraft} shell={shell} />
      <DayPicker days={proj.map((p) => p.date)} picked={preview ? dayIdx : 0} shell={shell} />
      <div className="plan-head">
        <h2>
          {preview
            ? words.previewDay(preview.date)
            : doneToday
              ? words.nextWorkout
              : words.todaysWorkout}
        </h2>
        <p className="muted small">{preview ? words.preview : words.plan(active)}</p>
      </div>
      {preview ? (
        <Plan data={data} warmup={preview.warm} row={previewRow} shell={shell} />
      ) : (
        <Plan data={data} warmup={warmupItems(data)} row={exerciseRow} shell={shell} />
      )}
    </div>
  );
};

// WHY: the Today screen stays mounted under an open workout, whose timer changes the store four
// times a second. It draws again only when what it shows changes.
export const Today = memo(TodayPage);
