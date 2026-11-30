import { SLOTS, currentLevel, ladderOf } from '../exercises/index.ts';
import { LevelBars } from '../exercises/ui.ts';
import type { Slot } from '../exercises/index.ts';
import { SLOT_ORDER, WEEK_GOAL, isActive, weekCalendar, weekGoalLeft } from '../programs/index.ts';
import type { CalendarDay, CalendarWeek } from '../programs/index.ts';
import { shortDate } from '../shared/index.ts';
import { BarChart, useText } from '../shared/ui.ts';
import { levelUps, seriesFor, sessionMinutes } from './sessions.ts';
import type { State } from './sessions.ts';
import { weekStreak } from './weeks.ts';

export type ProgressSection = 'overview' | 'history';

// WHY: the open section lives in the app store and the confirmation sheet in the app shell, so the
// screen asks the shell for both.
export interface ProgressShell {
  readonly pickSection: (section: ProgressSection) => void;
  readonly askDeleteSession: (id: string) => void;
}
interface Props {
  readonly data: Readonly<State>;
  readonly today: string;
  readonly section: ProgressSection;
  readonly shell: ProgressShell;
}

const WEEKS_SHOWN = 8;
const SESSIONS_SHOWN = 30;
const BARS_SHOWN = 12;

const Day = ({
  day,
  weekday,
  withLetter,
}: {
  readonly day: CalendarDay;
  readonly weekday: string;
  readonly withLetter: boolean;
}) => {
  const words = useText().progress;
  const what = words.day[day.trained ? 'done' : day.state];
  const className =
    'cal-day' +
    (day.state === 'today' ? ' today' : '') +
    (day.trained ? ' done' : '') +
    (day.state === 'future' ? ' future' : '');
  return (
    <span
      className={className}
      role="img"
      aria-label={words.day.label(weekday, shortDate(day.date), what)}
    >
      {withLetter ? <i className="cal-l">{weekday.charAt(0)}</i> : null}
      <b className="cal-dot">{day.trained ? words.done : ''}</b>
    </span>
  );
};

const Days = ({
  week,
  withLetter,
}: {
  readonly week: CalendarWeek;
  readonly withLetter: boolean;
}) => {
  const weekdays = useText().progress.weekdays;
  return week.days.map((day, i) => (
    <Day key={day.date} day={day} weekday={weekdays[i] ?? ''} withLetter={withLetter} />
  ));
};

const Weeks = ({ weeks }: { readonly weeks: readonly CalendarWeek[] }) => {
  const words = useText().progress;
  const current = weeks.at(-1);
  if (!current) return null;
  const left = weekGoalLeft(current.n);
  const met = left === 0;
  return (
    <>
      <div className="gcard pad">
        <h3 className="card-title">{words.thisWeek}</h3>
        <div className="cal-now">
          <Days week={current} withLetter />
        </div>
        <p className={'cal-goal-now' + (met ? ' met' : '')}>
          <b className="num">{words.weekCount(current.n, WEEK_GOAL)}</b>{' '}
          {met ? words.goalReached : words.goalLeft(left)}
        </p>
      </div>
      <div className="gcard pad">
        <h3 className="card-title">{words.earlierWeeks}</h3>
        {weeks
          .slice(0, -1)
          .toReversed()
          .map((week) => (
            <div key={week.start} className={'cal-week' + (week.goalMet ? ' met' : '')}>
              <span className="cal-wk">{shortDate(week.start)}</span>
              <div className="cal-days">
                <Days week={week} withLetter={false} />
              </div>
              <span className="cal-goal">
                {words.weekCount(week.n, WEEK_GOAL)}
                {week.goalMet ? words.goalMet : ''}
              </span>
            </div>
          ))}
      </div>
    </>
  );
};

const ExerciseCard = ({ data, slot }: { readonly data: Readonly<State>; readonly slot: Slot }) => {
  const text = useText();
  const words = text.progress;
  const active = isActive(data, slot);
  const level = currentLevel(data, slot);
  const series = seriesFor(data, slot);
  const bars = series.slice(-BARS_SHOWN).map((point) => ({
    value: point.total,
    up: point.promoted,
    label: shortDate(point.date),
    caption: words.caption(shortDate(point.date), point),
  }));
  return (
    <div className="gcard pad" id={'pc-' + slot}>
      <div className="pcard-top">
        <h3>{active ? level.name : SLOTS[slot].label}</h3>
        <span className="muted small">
          {active
            ? text.exercise.level(data.levels[slot].idx + 1, ladderOf(data, slot).length)
            : ''}
        </span>
      </div>
      <LevelBars state={data} slot={slot} />
      {bars.length ? (
        <BarChart
          // WHY: a workout added or deleted draws the chart again with no bar picked.
          key={series.length}
          items={bars}
          label={words.chart(SLOTS[slot].label)}
          height={96}
        />
      ) : (
        <p className="empty small" style={{ padding: '10px 0 0' }}>
          {active ? words.noRecords : words.waiting}
        </p>
      )}
    </div>
  );
};

const Overview = ({ data, today }: Pick<Props, 'data' | 'today'>) => {
  const words = useText().progress;
  const weeks = weekCalendar(data.sessions, WEEKS_SHOWN, today, WEEK_GOAL);
  const workouts = data.sessions.length;
  const ups = levelUps(data);
  return (
    <>
      <div className="stats">
        <div className="stat">
          <b className="num">{workouts}</b>
          <span>{words.workouts(workouts)}</span>
        </div>
        <div className="stat">
          <b className="num">{weekStreak(weeks)}</b>
          <span>{words.streak}</span>
        </div>
        <div className="stat">
          <b className="num">{ups}</b>
          <span>{words.levelUps(ups)}</span>
        </div>
      </div>
      <Weeks weeks={weeks} />
      <h2 className="sec-title">{words.eachExercise}</h2>
      <p className="muted small">{words.chartHint}</p>
      {SLOT_ORDER.map((slot) => (
        <ExerciseCard key={slot} data={data} slot={slot} />
      ))}
    </>
  );
};

const History = ({ data, shell }: Pick<Props, 'data' | 'shell'>) => {
  const text = useText();
  const words = text.progress;
  if (!data.sessions.length) return <p className="empty">{words.noWorkouts}</p>;
  return (
    <div className="sess-list">
      {data.sessions
        .toReversed()
        .slice(0, SESSIONS_SHOWN)
        .map((session) => {
          const entries = session.entries ?? {};
          return (
            <details key={session.id} className="sess">
              <summary>
                <span>{shortDate(session.date)}</span>
                <span className="muted">
                  {text.session.length(Object.keys(entries).length, sessionMinutes(session))}
                </span>
              </summary>
              <ul>
                {SLOT_ORDER.flatMap((slot) => {
                  const entry = entries[slot];
                  if (!entry) return [];
                  return [
                    <li key={slot}>
                      <span>
                        {entry.name}
                        {entry.promotedTo ? <span className="up-tag">{words.levelUp}</span> : null}
                      </span>
                      <span>{text.exercise.sets(entry)}</span>
                    </li>,
                  ];
                })}
              </ul>
              <button
                className="btn ghost del-sess"
                onClick={() => {
                  shell.askDeleteSession(session.id);
                }}
              >
                {words.delete.button}
              </button>
            </details>
          );
        })}
    </div>
  );
};

const SECTIONS: readonly ProgressSection[] = ['overview', 'history'];

export const Progress = ({ data, today, section, shell }: Props) => {
  const words = useText().progress;
  return (
    <div className="wrap">
      <div className="page-head">
        <h1>{words.title}</h1>
      </div>
      <div className="segsel" role="group" aria-label={words.sections}>
        {SECTIONS.map((s) => (
          <button
            key={s}
            aria-pressed={section === s}
            onClick={() => {
              shell.pickSection(s);
            }}
          >
            {words[s]}
          </button>
        ))}
      </div>
      {section === 'overview' ? (
        <Overview data={data} today={today} />
      ) : (
        <History data={data} shell={shell} />
      )}
    </div>
  );
};
