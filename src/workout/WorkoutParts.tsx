import type { ReactNode } from 'react';
import { SLOTS } from '../exercises/index.ts';
import { Video, VideoChoice } from '../exercises/ui.ts';
import type { Level, Slot, SlotInfo } from '../exercises/index.ts';
import type { WarmupStep } from '../programs/index.ts';
import { warmupVideoKey } from '../programs/index.ts';
import type { Dictionary } from '../shared/index.ts';
import type { readout } from './readout.ts';
import { swapChoices, targetOf, warmupIndex } from './screen.ts';
import type { Workout, WorkoutEvent } from './types.ts';

// WHY: what the workout screen asks of the app: passing an event to the workout, asking before
// leaving, opening how to do the exercise, skipping it (which the app reports in a toast),
// swapping a warm-up item in the history and closing the summary.
export interface WorkoutShell {
  readonly send: (event: WorkoutEvent) => void;
  readonly askLeave: () => void;
  readonly openExercise: (slot: Slot) => void;
  readonly skipExercise: (slot: Slot) => void;
  readonly swapWarmup: (base: string, alt: string) => void;
  readonly close: () => void;
}
export type Words = Dictionary['workout'];
export type Readout = ReturnType<typeof readout>;
const slots: Readonly<Record<Slot, SlotInfo>> = SLOTS;

// WHY: the parts of one screen of the workout. The body lays them out in one order, so the video
// box stays at the same place and React keeps its player from one screen to the next.
export interface Parts {
  readonly group?: string;
  readonly title: string;
  readonly hero: ReactNode;
  readonly beforeCue?: ReactNode;
  readonly cue: string;
  readonly afterCue?: ReactNode;
  readonly video: ReactNode;
  // WHY: the buttons sit in a bar at the bottom: the main action as a wide pill between two round
  // buttons (back on the left, skip on the right), with the other actions in a row above it. How
  // to sits in the top bar, beside the progress.
  readonly more: ReactNode;
  readonly primary: ReactNode;
  readonly left?: ReactNode;
  readonly right?: ReactNode;
  readonly help?: ReactNode;
}
const Button = ({
  className,
  label,
  onClick,
  children,
  disabled,
}: {
  readonly className?: string;
  readonly label?: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
  readonly disabled?: boolean;
}) => (
  <button className={className} aria-label={label} onClick={onClick} disabled={disabled}>
    {children}
  </button>
);

const Icon = ({ d, width = 3 }: { readonly d: string; readonly width?: number }) => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={width}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
const BACK = 'M15 5l-7 7 7 7';
const SKIP = 'M6 5l7 7-7 7M13 5l7 7-7 7';
const CHECK = 'M5 12.5l4.5 4.5L19 7.5';

const Round = ({
  label,
  icon,
  onClick,
}: {
  readonly label: string;
  readonly icon: string;
  readonly onClick: () => void;
}) => (
  <Button className="w-round" label={label} onClick={onClick}>
    <Icon d={icon} />
  </Button>
);

export const Primary = ({
  onClick,
  check,
  children,
}: {
  readonly onClick: () => void;
  readonly check?: boolean;
  readonly children: ReactNode;
}) => (
  <Button className="btn tape w-primary" onClick={onClick}>
    {check ? <Icon d={CHECK} width={3.5} /> : null}
    {children}
  </Button>
);

const PauseButton = ({
  workout,
  shell,
  words,
}: {
  readonly workout: Workout;
  readonly shell: WorkoutShell;
  readonly words: Words;
}) => (
  <Button
    className="btn ghost"
    onClick={() => {
      shell.send({ type: 'pause' });
    }}
  >
    {workout.pausedAt ? words.resume : words.pause}
  </Button>
);

const timerText = (ro: Readout, words: Words): string =>
  words.timer({ countdown: ro.countdown, remaining: ro.remaining ?? 0 });

const WarmupSwap = ({
  item,
  shell,
  words,
}: {
  readonly item: WarmupStep;
  readonly shell: WorkoutShell;
  readonly words: Words;
}) => {
  const choices = swapChoices(item);
  if (!choices) return null;
  const options = [{ id: '', label: words.swap.guide }, ...choices.alts];
  return (
    <div className="swap">
      <p className="muted small">{words.swap.hint}</p>
      <div className="pathsel" role="group" aria-label={words.swap.label}>
        {options.map((o) => (
          <button
            key={o.id}
            aria-pressed={choices.picked === o.id}
            onClick={() => {
              shell.swapWarmup(choices.base, o.id);
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
};

// WHY: a button's click handler that sends one workout event.
const sender = (shell: WorkoutShell) => (event: WorkoutEvent) => () => {
  shell.send(event);
};

const warmupParts = (w: Workout, ro: Readout, shell: WorkoutShell, words: Words): Parts => {
  const index = warmupIndex(w);
  const item = w.warmup[index];
  if (!item) throw new Error('The workout has no warm-up item ' + String(index));
  const send = sender(shell);
  const running = Boolean(item.secs && w.warmEnd);
  const adjust = (d: number) => (
    <Button
      label={words.adjustLabel(d)}
      onClick={send({ type: 'warmAdjust', d })}
      disabled={ro.countdown > 0}
    >
      {words.adjust(d)}
    </Button>
  );
  return {
    group: words.warmupItem(index + 1, w.warmup.length),
    title: item.name,
    hero: running ? (
      <div className="w-hero timer">
        {adjust(-20)}
        <span className="num" id="warmTime">
          {timerText(ro, words)}
        </span>
        {adjust(20)}
      </div>
    ) : (
      <div className="w-hero">
        <span className="num">{item.n}</span>
        <span className="unit">{item.unit}</span>
      </div>
    ),
    cue: item.how.join(' · '),
    afterCue: <WarmupSwap item={item} shell={shell} words={words} />,
    video: item.q ? <Video videoKey={warmupVideoKey(item)} query={item.q} /> : null,
    more: running ? (
      <PauseButton workout={w} shell={shell} words={words} />
    ) : (
      <>
        {item.secs ? (
          <Button className="btn ghost" onClick={send({ type: 'warmTimer' })}>
            {words.startTimer}
          </Button>
        ) : null}
        <Button className="btn ghost" label={words.skipWarmup} onClick={send({ type: 'begin' })}>
          {words.skipAll}
        </Button>
      </>
    ),
    primary: (
      <Primary check onClick={send({ type: 'warmNext' })}>
        {words.done}
      </Primary>
    ),
    left:
      index > 0 ? (
        <Round label={words.back} icon={BACK} onClick={send({ type: 'warmBack' })} />
      ) : null,
    right: <Round label={words.skipItem} icon={SKIP} onClick={send({ type: 'warmSkip' })} />,
  };
};

const stepOf = (w: Workout, i: number) => {
  const step = w.steps[i];
  const logged = step ? w.logged[step.slot] : undefined;
  if (!step || !logged) throw new Error('The workout has no step ' + String(i));
  return { step, logged };
};

const Sides = ({ w, words }: { readonly w: Workout; readonly words: Words }) => (
  <div className="sides" aria-label={words.sides}>
    <span className={w.side ? 'done' : 'cur'}>{words.right}</span>
    <span className={w.side ? 'cur' : ''}>{words.left}</span>
  </div>
);

const setParts = (w: Workout, ro: Readout, shell: WorkoutShell, words: Words): Parts => {
  const { step, logged } = stepOf(w, w.i);
  const level: Level = logged.level;
  const send = sender(shell);
  const holding = level.kind === 'hold' && Boolean(w.holdStart);
  return {
    group: words.set(step.group, step.set),
    title: level.name,
    hero: holding ? (
      <div className="w-hero">
        <span className="num" id="holdTime">
          {timerText(ro, words)}
        </span>
      </div>
    ) : (
      <div className="w-hero">
        <span className="num">{targetOf(logged, step.set)}</span>
        <span className="unit">{words.target(level)}</span>
      </div>
    ),
    beforeCue: level.perSide && level.kind === 'hold' ? <Sides w={w} words={words} /> : null,
    cue: level.cues[0] ?? slots[step.slot].general[0] ?? '',
    video: <VideoChoice level={level} />,
    more: holding ? (
      <Button className="btn ghost" onClick={send({ type: 'miss' })}>
        {words.stopMissed}
      </Button>
    ) : (
      <>
        <Button className="btn ghost" onClick={send({ type: 'miss' })}>
          {words.miss}
        </Button>
        {level.kind === 'hold' ? (
          <Button className="btn ghost" onClick={send({ type: 'holdStart' })}>
            {words.startTimer}
          </Button>
        ) : null}
      </>
    ),
    primary: holding ? (
      <Primary onClick={send({ type: 'pause' })}>{w.pausedAt ? words.resume : words.pause}</Primary>
    ) : (
      <Primary check onClick={send({ type: 'hit' })}>
        {words.hit}
      </Primary>
    ),
    left: <Round label={words.back} icon={BACK} onClick={send({ type: 'back' })} />,
    right: (
      <Round
        label={words.skipExercise}
        icon={SKIP}
        onClick={() => {
          shell.skipExercise(step.slot);
        }}
      />
    ),
    help: (
      <button
        className="w-x w-help"
        aria-label={words.howTo}
        onClick={() => {
          shell.openExercise(step.slot);
        }}
      >
        ?
      </button>
    ),
  };
};

const restParts = (w: Workout, ro: Readout, shell: WorkoutShell, words: Words): Parts => {
  const next = ro.next >= 0 ? stepOf(w, ro.next) : null;
  const send = sender(shell);
  return {
    group: words.upNext,
    title: next ? next.logged.level.name : words.rest,
    hero: (
      <div className="w-hero">
        <span className="num" id="restTime">
          {words.clock(ro.remaining ?? 0)}
        </span>
      </div>
    ),
    cue: next
      ? words.next(next.step.set, {
          kind: next.logged.level.kind,
          perSide: next.logged.level.perSide,
          target: targetOf(next.logged, next.step.set),
        })
      : '',
    video: next ? <VideoChoice level={next.logged.level} /> : null,
    more: (
      <>
        <PauseButton workout={w} shell={shell} words={words} />
        <Button className="btn ghost" onClick={send({ type: 'restAdd' })}>
          {words.restMore}
        </Button>
      </>
    ),
    primary: <Primary onClick={send({ type: 'restSkip' })}>{words.skip}</Primary>,
    left: <Round label={words.back} icon={BACK} onClick={send({ type: 'back' })} />,
  };
};

export const partsOf = (
  w: Workout,
  ro: Readout,
  shell: WorkoutShell,
  words: Words
): Parts | null => {
  switch (w.phase) {
    case 'warmup':
      return warmupParts(w, ro, shell, words);
    case 'set':
      return setParts(w, ro, shell, words);
    case 'rest':
      return restParts(w, ro, shell, words);
    case 'summary':
      return null;
  }
};
