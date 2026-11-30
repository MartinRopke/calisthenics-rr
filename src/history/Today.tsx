import { memo } from 'react';
import { SLOT_ORDER, WEEK_GOAL, isActive, scheduleHint } from '../programs/index.ts';
import { useText } from '../shared/index.ts';
import { Plan } from './Plan.tsx';
import type { PlanShell } from './Plan.tsx';
import { todayProjection } from './projection.ts';
import type { StoredSession } from './schemas.ts';
import { sessionMinutes } from './sessions.ts';
import type { State } from './sessions.ts';
import { weeklyCounts } from './weeks.ts';

// WHY: starting a workout, the sheets and the picked day belong to the app shell and the app store,
// so the screen asks the shell for each.
export interface TodayShell extends PlanShell {
  readonly start: () => void;
  readonly resume: () => void;
  readonly discardDraft: () => void;
  readonly pickDay: (dayIdx: number) => void;
}
interface Props {
  readonly data: Readonly<State>;
  readonly today: string;
  readonly dayIdx: number;
  readonly hasDraft: boolean;
  readonly shell: TodayShell;
}
type Data = Props['data'];

const Week = ({ data, today }: { readonly data: Data; readonly today: string }) => {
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
const Hero = ({
  data,
  today,
  doneToday,
  hasDraft,
  shell,
}: Omit<Props, 'dayIdx'> & { readonly doneToday: StoredSession | undefined }) => {
  const text = useText();
  const words = text.today;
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
  readonly days: readonly string[];
  readonly picked: number;
  readonly shell: TodayShell;
}) => {
  const words = useText().today;
  return (
    <div className="daysel" role="group" aria-label={words.dayPicker}>
      {[words.pickToday, ...days.map(words.day)].map((label, i) => (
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
  const { doneToday, upcoming, shownDay, preview } = todayProjection(data, today, dayIdx);
  const active = SLOT_ORDER.filter((slot) => isActive(data, slot)).length;
  return (
    <div className="wrap">
      <div className="page-head head-row">
        <div>
          <h1>{words.title}</h1>
          <p className="date">{words.date(today)}</p>
        </div>
        <Week data={data} today={today} />
      </div>
      <Hero data={data} today={today} doneToday={doneToday} hasDraft={hasDraft} shell={shell} />
      <DayPicker days={upcoming.map((p) => p.date)} picked={shownDay} shell={shell} />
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
      <Plan data={data} preview={preview} shell={shell} />
    </div>
  );
};

// WHY: the Today screen stays mounted under an open workout, whose timer changes the store four
// times a second. It draws again only when what it shows changes.
export const Today = memo(TodayPage);
