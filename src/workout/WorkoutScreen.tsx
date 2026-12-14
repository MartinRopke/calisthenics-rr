import type { ReactNode } from 'react';
import { useText } from '../shared/ui.ts';
import { readout } from './readout.ts';
import { screenVideo } from './screen.ts';
import { partsOf } from './WorkoutParts.tsx';
import type { Parts, Readout, Words, WorkoutShell } from './WorkoutParts.tsx';
import { SummaryBody } from './WorkoutSummary.tsx';
import type { Summary, Workout } from './types.ts';

interface Props {
  readonly workout: Workout;
  readonly summary: Summary | null;
  readonly now: number;
  readonly shell: WorkoutShell;
}

const Segments = ({ ro, words }: { readonly ro: Readout; readonly words: Words }) => {
  const { done, total } = ro.progress;
  return (
    <div
      className="w-segs"
      role="progressbar"
      aria-valuenow={done}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-label={words.progress}
    >
      {Array.from({ length: total }, (_, q) => (
        <i key={q} className={q < done ? 'done' : q === done ? 'cur' : ''}></i>
      ))}
    </div>
  );
};

// WHY: the X leaves a workout in progress, asking first, and closes the summary of one that ended.
const Head = ({
  ro,
  label,
  sub,
  help,
  over,
  shell,
  words,
}: {
  readonly ro: Readout;
  readonly label: string;
  readonly sub?: ReactNode;
  readonly help?: ReactNode;
  readonly over?: boolean;
  readonly shell: WorkoutShell;
  readonly words: Words;
}) => (
  <div className="w-head">
    <div className="w-top">
      <button
        className="w-x"
        aria-label={over ? words.close : words.leave}
        onClick={over ? shell.close : shell.askLeave}
      >
        {words.leaveMark}
      </button>
      <div className="w-bars">
        <div className="w-row">
          <Segments ro={ro} words={words} />
          <span className="w-count">{label}</span>
        </div>
        {sub}
      </div>
      {help}
    </div>
  </div>
);

const RestBar = ({ ro, words }: { readonly ro: Readout; readonly words: Words }) => {
  const left = ro.remaining ?? 0;
  const total = ro.total ?? 1;
  const pct = Math.max(0, Math.min(100, 100 * (1 - left / total)));
  return (
    <div className="w-row">
      <div className="w-prog sub">
        <i style={{ width: String(pct) + '%' }}></i>
      </div>
      <span className="w-count">{words.clock(left)}</span>
    </div>
  );
};
const Body = ({ parts }: { readonly parts: Parts }) => (
  <div className="w-body">
    <div className="w-title">
      <p className="w-group">{parts.group}</p>
      <h1 className="w-name">{parts.title}</h1>
    </div>
    {parts.hero}
    {parts.beforeCue}
    <p className="w-cue">
      <span>{parts.cue}</span>
    </p>
    {parts.afterCue}
    <div className="vid-keep">{parts.video}</div>
    <div className="w-actions">{parts.more}</div>
    <div className="w-bar">
      {parts.left ?? <span className="w-round-gap"></span>}
      {parts.primary}
      {parts.right ?? <span className="w-round-gap"></span>}
    </div>
  </div>
);
// WHY: the guided workout over the page. A new screen enters with its animation, except when it
// shows the same video as the one before, which keeps playing without a reload.
export const WorkoutScreen = ({ workout: w, summary, now, shell }: Props) => {
  const words = useText().workout;
  const ro = readout(w, now);
  const parts = partsOf(w, ro, shell, words);
  const { done, total } = ro.progress;
  return (
    <div
      key={screenVideo(w) ?? [w.phase, w.i, w.side].join(':')}
      className="overlay enter"
      role="region"
      aria-label={words.region}
    >
      {parts ? (
        <>
          <Head
            ro={ro}
            label={words.count(Math.min(done + 1, total), total)}
            sub={w.phase === 'rest' ? <RestBar ro={ro} words={words} /> : null}
            help={parts.help}
            shell={shell}
            words={words}
          />
          <Body parts={parts} />
        </>
      ) : (
        <>
          <Head ro={ro} label="" over shell={shell} words={words} />
          <SummaryBody summary={summary} onDone={shell.close} />
        </>
      )}
    </div>
  );
};
