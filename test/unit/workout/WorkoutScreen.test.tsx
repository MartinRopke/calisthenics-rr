import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { defaultState, swapWarmup } from '../../../src/history/index.ts';
import { advance, start } from '../../../src/workout/index.ts';
import { WorkoutScreen } from '../../../src/workout/ui.ts';
import type { Summary, Workout, WorkoutEvent } from '../../../src/workout/index.ts';
import type { WorkoutShell } from '../../../src/workout/ui.ts';

const T0 = new Date('2026-11-16T10:00:00').getTime(); // WHY: a Monday.

type Tap = Exclude<WorkoutEvent['type'], 'warmAdjust' | 'warmSwap' | 'changeLevel' | 'tick'>;
const after = (taps: readonly Tap[], at = T0, w = start(defaultState(), T0)): Workout =>
  taps.reduce<Workout>((now, type) => advance(now, { type }, at).workout, w);

// WHY: a stand in for the app, which passes each event to the workout and asks before leaving.
const renderScreen = (workout: Workout, now = T0, summary: Summary | null = null) => {
  const calls: unknown[] = [];
  const shell: WorkoutShell = {
    send: (event) => {
      calls.push(event);
    },
    askLeave: () => {
      calls.push('askLeave');
    },
    openExercise: (slot) => {
      calls.push(['openExercise', slot]);
    },
    skipExercise: (slot) => {
      calls.push(['skipExercise', slot]);
    },
    swapWarmup: (base, alt) => {
      calls.push(['swapWarmup', base, alt]);
    },
    close: () => {
      calls.push('close');
    },
  };
  render(<WorkoutScreen workout={workout} summary={summary} now={now} shell={shell} />);
  return { calls, user: userEvent.setup() };
};
const workout = () => screen.getByRole('region', { name: 'Workout in progress' });
const button = (name: string) => within(workout()).getByRole('button', { name });

// WHY: the default workout starts with 4 warm-up items, the first being the wrist prep
// and the last the 30 s dead bug, whose timer starts on arrival. Then come 3 sets of the
// squat (3 × 5), as pair 1 has no pull-up without the bar. Skipping 4 exercises reaches the plank,
// a 10 s hold that starts after a 3 s count, and one more the Copenhagen plank, done per side.
describe('the workout screen', () => {
  // WHY: the first test of a file also pays for loading React and jsdom, so it asks the cheapest
  // query to stay inside the time budget.
  it('shows the warm-up item and where it is in the warm-up', () => {
    renderScreen(start(defaultState(), T0));
    expect(screen.getByText('Warm-up · Item 1 of 4')).toBeInTheDocument();
  });

  it('names the warm-up item in its heading', () => {
    renderScreen(start(defaultState(), T0));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('GMB wrist prep');
  });

  it('shows how far the workout is', () => {
    renderScreen(after(['begin']));
    expect(screen.getByRole('progressbar', { name: 'Workout progress' })).toHaveAttribute(
      'aria-valuenow',
      '4'
    );
  });

  it('moves to the next warm-up item on Done', async () => {
    const { calls, user } = renderScreen(start(defaultState(), T0));
    await user.click(button('Done'));
    expect(calls).toStrictEqual([{ type: 'warmNext' }]);
  });

  it('goes back to the previous warm-up item', async () => {
    const { calls, user } = renderScreen(after(['warmNext']));
    await user.click(button('Back'));
    expect(calls).toStrictEqual([{ type: 'warmBack' }]);
  });

  it('offers no way back on the first warm-up item', () => {
    renderScreen(start(defaultState(), T0));
    expect(within(workout()).queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();
  });

  it('skips one warm-up item', async () => {
    const { calls, user } = renderScreen(start(defaultState(), T0));
    await user.click(button('Skip this item'));
    expect(calls).toStrictEqual([{ type: 'warmSkip' }]);
  });

  it('skips the whole warm-up', async () => {
    const { calls, user } = renderScreen(start(defaultState(), T0));
    await user.click(button('Skip warm-up'));
    expect(calls).toStrictEqual([{ type: 'begin' }]);
  });

  it('swaps a warm-up item for one that needs no equipment', async () => {
    const { calls, user } = renderScreen(after(['warmNext']));
    await user.click(button('Wall slides'));
    expect(calls).toStrictEqual([['swapWarmup', 'shoulder', 'shoulder_wall']]);
  });

  it('goes back to the guide item from a swap', async () => {
    const swapped = start(swapWarmup(defaultState(), 'shoulder', 'shoulder_wall'), T0);
    const { calls, user } = renderScreen(after(['warmNext'], T0, swapped));
    await user.click(button('Band or t-shirt'));
    expect(calls).toStrictEqual([['swapWarmup', 'shoulder', '']]);
  });

  it('marks the warm-up swap in use', () => {
    renderScreen(
      after(['warmNext'], T0, start(swapWarmup(defaultState(), 'shoulder', 'shoulder_wall'), T0))
    );
    expect(button('Wall slides')).toHaveAttribute('aria-pressed', 'true');
  });

  it('starts the timer of a timed warm-up item come back to', async () => {
    const { calls, user } = renderScreen(after(['begin', 'back']));
    await user.click(button('Start timer'));
    expect(calls).toStrictEqual([{ type: 'warmTimer' }]);
  });

  it('counts the 10 s to get into position and the 3, 2, 1 before a warm-up timer starts', () => {
    renderScreen(after(['warmNext', 'warmNext', 'warmNext', 'warmTimer']));
    expect(screen.getByText('13')).toBeInTheDocument();
  });

  it('keeps the time of a warm-up timer fixed during the 3, 2, 1', () => {
    renderScreen(after(['warmNext', 'warmNext', 'warmNext', 'warmTimer']));
    expect(button('Plus 20 seconds')).toBeDisabled();
  });

  it('shows the seconds left once a warm-up timer runs', () => {
    renderScreen(after(['warmNext', 'warmNext', 'warmNext', 'warmTimer']), T0 + 23_000);
    expect(screen.getByText('20 s')).toBeInTheDocument();
  });

  it('adds 20 seconds to a running warm-up timer', async () => {
    const timed = after(['warmNext', 'warmNext', 'warmNext', 'warmTimer']);
    const { calls, user } = renderScreen(timed, T0 + 15_000);
    await user.click(button('Plus 20 seconds'));
    expect(calls).toStrictEqual([{ type: 'warmAdjust', d: 20 }]);
  });

  it('takes 20 seconds off a running warm-up timer', async () => {
    const timed = after(['warmNext', 'warmNext', 'warmNext', 'warmTimer']);
    const { calls, user } = renderScreen(timed, T0 + 15_000);
    await user.click(button('Minus 20 seconds'));
    expect(calls).toStrictEqual([{ type: 'warmAdjust', d: -20 }]);
  });

  it('shows the set, its group and its target', () => {
    renderScreen(after(['begin']));
    expect(screen.getByText('Pair 1 of 3 · Set 1 of 3')).toBeInTheDocument();
  });

  it('names the exercise of the set', () => {
    renderScreen(after(['begin']));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Squat');
  });

  it('shows the target of the set', () => {
    renderScreen(after(['begin']));
    expect(screen.getByText('reps target')).toBeInTheDocument();
  });

  it('logs a set that hit its target', async () => {
    const { calls, user } = renderScreen(after(['begin']));
    await user.click(button('Hit target'));
    expect(calls).toStrictEqual([{ type: 'hit' }]);
  });

  it('logs a missed set', async () => {
    const { calls, user } = renderScreen(after(['begin']));
    await user.click(button('Missed'));
    expect(calls).toStrictEqual([{ type: 'miss' }]);
  });

  it('opens how to do the exercise', async () => {
    const { calls, user } = renderScreen(after(['begin']));
    await user.click(button('How to'));
    expect(calls).toStrictEqual([['openExercise', 'squat']]);
  });

  it('skips the exercise', async () => {
    const { calls, user } = renderScreen(after(['begin']));
    await user.click(button('Skip exercise'));
    expect(calls).toStrictEqual([['skipExercise', 'squat']]);
  });

  it('goes back from a set', async () => {
    const { calls, user } = renderScreen(after(['begin']));
    await user.click(button('Back'));
    expect(calls).toStrictEqual([{ type: 'back' }]);
  });

  it('asks before leaving the workout', async () => {
    const { calls, user } = renderScreen(after(['begin']));
    await user.click(button('Leave workout'));
    expect(calls).toStrictEqual(['askLeave']);
  });

  it('shows the rest left and what comes next', () => {
    renderScreen(after(['begin', 'hit']), T0 + 30_000);
    expect(within(workout()).getAllByText('1:00')).toHaveLength(2);
  });

  it('names the next set during a rest', () => {
    renderScreen(after(['begin', 'hit']));
    expect(screen.getByText('Set 2 of 3 · target 5 reps')).toBeInTheDocument();
  });

  it('adds 15 seconds to the rest', async () => {
    const { calls, user } = renderScreen(after(['begin', 'hit']));
    await user.click(button('+ 15 s'));
    expect(calls).toStrictEqual([{ type: 'restAdd' }]);
  });

  it('ends the rest early', async () => {
    const { calls, user } = renderScreen(after(['begin', 'hit']));
    await user.click(button('Skip'));
    expect(calls).toStrictEqual([{ type: 'restSkip' }]);
  });

  it('pauses the rest', async () => {
    const { calls, user } = renderScreen(after(['begin', 'hit']));
    await user.click(button('Pause'));
    expect(calls).toStrictEqual([{ type: 'pause' }]);
  });

  it('offers to resume a paused rest', () => {
    renderScreen(after(['begin', 'hit', 'pause']));
    expect(button('Resume')).toBeInTheDocument();
  });

  it('shows the seconds left of a hold', () => {
    const plank = after(['begin', ...Array<Tap>(4).fill('skip')]);
    renderScreen(plank, T0 + 8_000);
    expect(screen.getByText('5 s')).toBeInTheDocument();
  });

  it('stops a hold as missed', async () => {
    const plank = after(['begin', ...Array<Tap>(4).fill('skip')]);
    const { calls, user } = renderScreen(plank, T0 + 8_000);
    await user.click(button('Stop, missed'));
    expect(calls).toStrictEqual([{ type: 'miss' }]);
  });

  it('asks once for both sides of an exercise in reps done one side at a time', () => {
    const state = defaultState();
    state.levels.squat.idx = 2; // WHY: Split squat, per side
    renderScreen(after(['begin'], T0, start(state, T0)));
    expect(screen.getByText('reps per side target')).toBeInTheDocument();
    expect(screen.queryByText('Right side')).not.toBeInTheDocument();
  });

  it('shows the side of a hold done one side at a time', () => {
    const copenhagen = after(['begin', ...Array<Tap>(5).fill('skip')]);
    renderScreen(copenhagen);
    expect(screen.getByText('Right side')).toHaveClass('cur');
  });

  it('sums up a finished workout', () => {
    const summary: Summary = {
      durationSec: 1500,
      promotions: [{ slot: 'squat', from: 'Squat', to: 'Split squat' }],
      entries: {
        squat: {
          levelId: 'squat.sq',
          name: 'Squat',
          kind: 'reps',
          perSide: false,
          sets: [8, 8, 8],
          targets: [8, 8, 8],
        },
      },
    };
    renderScreen(after(['begin', 'finish']), T0, summary);
    expect(screen.getByText('25 min · 1 exercise')).toBeInTheDocument();
  });

  it('tells on the summary which exercises hit every target and which missed', () => {
    const entry = { kind: 'reps', perSide: false } as const;
    const summary: Summary = {
      durationSec: 600,
      promotions: [],
      entries: {
        squat: {
          ...entry,
          levelId: 'squat.sq',
          name: 'Squat',
          sets: [8, 8, 8],
          targets: [8, 8, 8],
        },
        row: {
          ...entry,
          levelId: 'row.hr',
          name: 'Horizontal row',
          sets: [6, 7, 6],
          targets: [7, 7, 7],
        },
      },
    };
    renderScreen(after(['begin', 'finish']), T0, summary);
    expect(screen.getByText('Target 3 × 8 · All hit')).toBeInTheDocument();
    expect(screen.getByText('Target 3 × 7 · Missed 2 of 3')).toBeInTheDocument();
    expect(
      screen.getByLabelText('Horizontal row: set 1 missed, set 2 hit, set 3 missed')
    ).toBeInTheDocument();
  });

  it('announces a level up on the summary', () => {
    const summary: Summary = {
      durationSec: 60,
      promotions: [{ slot: 'squat', from: 'Squat', to: 'Split squat' }],
      entries: {},
    };
    renderScreen(after(['begin', 'finish']), T0, summary);
    expect(
      screen.getByText('Level up: Squat → Split squat. Next time, start at 3 × 5.')
    ).toBeInTheDocument();
  });

  it('says when a finished workout has no sets', () => {
    renderScreen(after(['begin', 'finish']), T0, { durationSec: 0, promotions: [], entries: {} });
    expect(screen.getByText('No sets logged.')).toBeInTheDocument();
  });

  it('closes the summary', async () => {
    const summary: Summary = { durationSec: 0, promotions: [], entries: {} };
    const { calls, user } = renderScreen(after(['begin', 'finish']), T0, summary);
    await user.click(button('Close'));
    expect(calls).toStrictEqual(['close']);
  });
  it('closes the summary with the Done button at the bottom', async () => {
    const summary: Summary = { durationSec: 0, promotions: [], entries: {} };
    const { calls, user } = renderScreen(after(['begin', 'finish']), T0, summary);
    await user.click(button('Done'));
    expect(calls).toStrictEqual(['close']);
  });
});
