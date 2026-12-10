import type { ReactNode } from 'react';
import { SLOTS } from '../exercises/index.ts';
import { Video, VideoChoice } from '../exercises/ui.ts';
import type { Level, Slot, SlotInfo } from '../exercises/index.ts';
import type { WarmupStep } from '../programs/index.ts';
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
  readonly actions: ReactNode;
  readonly links: ReactNode;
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
  const done = (
    <Button className="btn tape" onClick={send({ type: 'warmNext' })}>
      {words.done}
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
    video: item.q ? <Video videoKey={'w.' + item.id} query={item.q} /> : null,
    actions: running ? (
      <>
        <PauseButton workout={w} shell={shell} words={words} />
        {done}
      </>
    ) : item.secs ? (
      <>
        <Button className="btn ghost" onClick={send({ type: 'warmTimer' })}>
          {words.startTimer}
        </Button>
        {done}
      </>
    ) : (
      done
    ),
    links: (
      <>
        {index > 0 ? <Button onClick={send({ type: 'warmBack' })}>{words.back}</Button> : null}
        <Button label={words.skipItem} onClick={send({ type: 'warmSkip' })}>
          {words.skip}
        </Button>
        <Button label={words.skipWarmup} onClick={send({ type: 'begin' })}>
          {words.skipAll}
        </Button>
        <Button label={words.finishWorkout} onClick={shell.askLeave}>
          {words.finish}
        </Button>
      </>
    ),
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
  const hit = (
    <Button className="btn tape" onClick={send({ type: 'hit' })}>
      {words.hit}
    </Button>
  );
  const miss = (
    <Button className="btn ghost" onClick={send({ type: 'miss' })}>
      {words.miss}
    </Button>
  );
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
    actions: holding ? (
      <>
        <PauseButton workout={w} shell={shell} words={words} />
        <Button className="btn ghost" onClick={send({ type: 'miss' })}>
          {words.stopMissed}
        </Button>
      </>
    ) : level.kind === 'hold' ? (
      <>
        {miss}
        <Button className="btn ghost" onClick={send({ type: 'holdStart' })}>
          {words.startTimer}
        </Button>
        {hit}
      </>
    ) : (
      <>
        {miss}
        {hit}
      </>
    ),
    links: (
      <>
        <Button onClick={send({ type: 'back' })}>{words.back}</Button>
        <Button
          onClick={() => {
            shell.openExercise(step.slot);
          }}
        >
          {words.howTo}
        </Button>
        <Button
          label={words.skipExercise}
          onClick={() => {
            shell.skipExercise(step.slot);
          }}
        >
          {words.skip}
        </Button>
        <Button label={words.finishWorkout} onClick={shell.askLeave}>
          {words.finish}
        </Button>
      </>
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
    actions: (
      <>
        <PauseButton workout={w} shell={shell} words={words} />
        <Button className="btn ghost" onClick={send({ type: 'restAdd' })}>
          {words.restMore}
        </Button>
        <Button className="btn tape" onClick={send({ type: 'restSkip' })}>
          {words.skip}
        </Button>
      </>
    ),
    links: (
      <>
        <Button onClick={send({ type: 'back' })}>{words.back}</Button>
        <Button label={words.finishWorkout} onClick={shell.askLeave}>
          {words.finish}
        </Button>
      </>
    ),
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
