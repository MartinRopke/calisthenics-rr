import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { SLOT_ORDER, warmupItems } from '../../../src/programs/index.ts';
import { currentLevel } from '../../../src/exercises/index.ts';
import { defaultState } from '../../../src/history/index.ts';
import { Today } from '../../../src/history/ui.ts';
import type { State } from '../../../src/history/index.ts';
import type { TodayShell } from '../../../src/history/ui.ts';
import { finish, mkW } from '../finished-workouts.ts';

const TODAY = '2026-03-04'; // WHY: a Wednesday.

// WHY: a history with one finished workout of 30 minutes per date, each logging the given sets.
const withWorkouts = (...days: readonly [string, Parameters<typeof mkW>[1]][]): State => {
  const state = defaultState();
  days.forEach(([date, sets]) => finish(state, mkW(state, sets), date, 1800));
  return state;
};

const withEquipment = (): State => {
  const state = defaultState();
  return { ...state, settings: { ...state.settings, hasBar: true, hasDip: true } };
};

// WHY: a stand in for the app shell, which starts the workout, opens the sheets and keeps the picked day
// in the store. It records each request.
const renderToday = ({
  data = defaultState(),
  today = TODAY,
  dayIdx = 0,
  hasDraft = false,
}: { data?: State; today?: string; dayIdx?: number; hasDraft?: boolean } = {}) => {
  const asked: string[] = [];
  const shell: TodayShell = {
    start: () => asked.push('start'),
    resume: () => asked.push('resume'),
    discardDraft: () => asked.push('discard'),
    pickDay: (i) => asked.push('day ' + String(i)),
    openExercise: (slot, levelId) => asked.push('exercise ' + slot + ' ' + String(levelId)),
    openWarmup: (id) => asked.push('warmup ' + id),
  };
  render(<Today data={data} today={today} dayIdx={dayIdx} hasDraft={hasDraft} shell={shell} />);
  return { asked, user: userEvent.setup() };
};

const row = (name: string) => screen.getByRole('button', { name: new RegExp('^' + name) });
// WHY: a number and its unit sit in separate elements, so the target is found by its whole text.
const wholeText = (text: string) => (_: string, el: Element | null) => el?.textContent === text;

describe('the Today screen', () => {
  // WHY: the first test of a file also pays for loading React and jsdom, so it asks the cheapest
  // query to stay inside the time budget.
  it('names the day', () => {
    renderToday();
    expect(screen.getByText('Wednesday, March 4')).toBeInTheDocument();
  });

  it('has the title Today', () => {
    renderToday();
    expect(screen.getByRole('heading', { level: 1, name: 'Today' })).toBeInTheDocument();
  });

  it('lists the warm-up, three pairs and the core trio with their rest', () => {
    renderToday();
    ['Warm-up', 'Pair 1 of 3', 'Pair 2 of 3', 'Pair 3 of 3', 'Core'].forEach((title) => {
      expect(screen.getByRole('heading', { level: 3, name: title })).toBeInTheDocument();
    });
    expect(screen.getAllByText('3 sets, 90 s rest')).toHaveLength(3);
    expect(screen.getByText('3 sets, 60 s rest')).toBeInTheDocument();
  });

  it('counts the warm-up items', () => {
    renderToday();
    expect(screen.getByText(String(warmupItems(defaultState()).length) + ' items')).toBeVisible();
  });

  it('shows the targets of each exercise', () => {
    renderToday();
    expect(within(row('Diamond push-up')).getByText(wholeText('3 × 5reps'))).toBeInTheDocument();
  });

  it('shows the targets of a hold in seconds', () => {
    renderToday({ data: withEquipment() });
    expect(
      within(row('Parallel bar support hold')).getByText(wholeText('3 × 10s'))
    ).toBeInTheDocument();
  });

  it('shows the level and the exercise it belongs to', () => {
    renderToday();
    expect(within(row('Diamond push-up')).getByText('Push-up · Level 4 of 5')).toBeInTheDocument();
  });

  it('locks the pull-up without the bar', () => {
    renderToday();
    expect(within(row('Pull-up')).getByText('Unlocks when you have the bar')).toBeVisible();
    expect(screen.queryByText('Scapular pulls')).not.toBeInTheDocument();
  });

  it('adds the pull-up with the bar', () => {
    renderToday({ data: withEquipment() });
    expect(screen.queryByText('Unlocks when you have the bar')).not.toBeInTheDocument();
    expect(screen.getByText('Scapular pulls')).toBeInTheDocument();
  });

  it('says what each exercise with equipment needs', () => {
    const data = withEquipment();
    renderToday({ data });
    const needs = [
      ...warmupItems(data).map((item) => item.equip),
      ...SLOT_ORDER.map((slot) => currentLevel(data, slot).equip),
    ].filter(Boolean);
    expect(screen.getAllByText(/^Needs: /).map((el) => el.textContent.trim())).toStrictEqual(
      needs.map((equip) => 'Needs: ' + String(equip))
    );
  });

  it('says how the warm-up items are done', () => {
    renderToday();
    expect(within(row('Squat sky reaches')).getByText('5 reps per side')).toBeVisible();
  });

  it('counts the exercises of the plan', () => {
    renderToday();
    expect(
      screen.getByText(
        'Warm-up and 7 exercises, in this order. Tap one for the video or to change its level.'
      )
    ).toBeInTheDocument();
  });
});

describe('the week on the Today screen', () => {
  it('counts the workouts done this week', () => {
    renderToday({ data: withWorkouts(['2026-03-02', { pushup: [5, 5, 5] }]) });
    expect(screen.getByLabelText('1 of 3 workouts this week')).toBeInTheDocument();
    expect(screen.getByText('1 of 3 this week')).toBeInTheDocument();
  });

  it('names the day of the last workout', () => {
    renderToday({ data: withWorkouts(['2026-03-02', { pushup: [5, 5, 5] }]) });
    expect(screen.getByText('Last workout: Mon, Mar 2')).toBeInTheDocument();
  });

  it('names no last workout in a new history', () => {
    renderToday();
    expect(screen.queryByText(/^Last workout/)).not.toBeInTheDocument();
  });
});

describe('what Today says about the day', () => {
  it.each([
    ['2026-03-04', 'Today is a full routine day.'],
    ['2026-03-05', 'Today is a skill, mobility or rest day. You can still train if you want.'],
  ])('tells whether %s is a workout day', (today, text) => {
    renderToday({ today });
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('asks for a day of rest after a workout', () => {
    renderToday({ data: withWorkouts(['2026-03-03', { pushup: [5, 5, 5] }]) });
    expect(
      screen.getByText(
        'You trained yesterday. The guide asks for at least one day between workouts.'
      )
    ).toBeInTheDocument();
  });

  it('starts the workout', async () => {
    const { asked, user } = renderToday();
    await user.click(screen.getByRole('button', { name: 'Start workout' }));
    expect(asked).toStrictEqual(['start']);
  });
});

describe('Today after a workout today', () => {
  const doneToday = () => withWorkouts([TODAY, { pushup: [5, 5, 5], squat: [5, 5, 5] }]);

  it('says the workout is done and how long it was', () => {
    renderToday({ data: doneToday() });
    expect(screen.getByText('Workout done today')).toBeInTheDocument();
    expect(screen.getByText('2 exercises · 30 min')).toBeInTheDocument();
  });

  it('offers to repeat the workout', async () => {
    const { asked, user } = renderToday({ data: doneToday() });
    await user.click(screen.getByRole('button', { name: 'Repeat workout' }));
    expect(asked).toStrictEqual(['start']);
  });

  it('shows the next workout', () => {
    renderToday({ data: doneToday() });
    expect(screen.getByRole('heading', { level: 2, name: 'Next workout' })).toBeInTheDocument();
  });
});

describe('the offer to resume a workout', () => {
  it('replaces the start button', () => {
    renderToday({ hasDraft: true });
    expect(screen.queryByRole('button', { name: 'Start workout' })).not.toBeInTheDocument();
  });

  it('keeps the hint about the day after a workout today', () => {
    renderToday({ data: withWorkouts([TODAY, { pushup: [5, 5, 5] }]), hasDraft: true });
    expect(screen.getByText('You already trained today.')).toBeInTheDocument();
  });

  it('continues the workout', async () => {
    const { asked, user } = renderToday({ hasDraft: true });
    await user.click(screen.getByRole('button', { name: 'Continue workout' }));
    expect(asked).toStrictEqual(['resume']);
  });

  it('discards the workout', async () => {
    const { asked, user } = renderToday({ hasDraft: true });
    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(asked).toStrictEqual(['discard']);
  });
});

describe('the day picker', () => {
  const days = () => within(screen.getByRole('group', { name: 'Choose a day' }));

  it('offers today and the next three workout days', () => {
    renderToday();
    expect(
      days()
        .getAllByRole('button')
        .map((b) => b.textContent)
    ).toStrictEqual(['Today', '6 Fri', '9 Mon', '11 Wed']);
  });

  it('marks the picked day', () => {
    renderToday({ dayIdx: 2 });
    expect(days().getByRole('button', { name: '9 Mon' })).toHaveAttribute('aria-pressed', 'true');
    expect(days().getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows today when the picked day is past the plan', () => {
    renderToday({ dayIdx: 9 });
    expect(days().getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('asks the shell to pick the day tapped', async () => {
    const { asked, user } = renderToday();
    await user.click(days().getByRole('button', { name: '6 Fri' }));
    expect(asked).toStrictEqual(['day 1']);
  });
});

describe('the preview of a future workout', () => {
  it('names the day and says the targets assume every target was hit', () => {
    renderToday({ dayIdx: 1 });
    expect(screen.getByRole('heading', { level: 2, name: 'Friday, March 6' })).toBeVisible();
    expect(
      screen.getByText(
        'Preview. Targets assume you hit every target in the workouts before. They change if you miss.'
      )
    ).toBeInTheDocument();
  });

  it('says by how many reps the targets went up', () => {
    renderToday({ dayIdx: 1 });
    const pushup = within(row('Diamond push-up'));
    expect(pushup.getByText('+1 rep')).toBeInTheDocument();
    expect(pushup.getByText('was 3 × 5')).toBeInTheDocument();
  });

  it('says by how many seconds the targets of a hold went up', () => {
    renderToday({ data: withEquipment(), dayIdx: 1 });
    const hold = within(row('Parallel bar support hold'));
    expect(hold.getByText('+5 s')).toBeInTheDocument();
    expect(hold.getByText('was 3 × 10')).toBeInTheDocument();
  });

  it('marks a new level and names the one before', () => {
    const data = withWorkouts(
      ['2026-02-25', { pushup: [5, 5, 5] }],
      ['2026-02-27', { pushup: [6, 6, 6] }],
      ['2026-03-02', { pushup: [7, 7, 7] }]
    );
    renderToday({ data, dayIdx: 1 });
    expect(screen.getByText('New level')).toBeInTheDocument();
    expect(screen.getByText('was: Diamond push-up')).toBeInTheDocument();
  });

  it('names the level an exercise moves up to after the workout', () => {
    const data = withWorkouts(
      ['2026-02-25', { pushup: [5, 5, 5] }],
      ['2026-02-27', { pushup: [6, 6, 6] }]
    );
    renderToday({ data, dayIdx: 1 });
    expect(within(row('Diamond push-up')).getByText(/^then: /)).toBeInTheDocument();
  });

  it('marks nothing as changed on today', () => {
    renderToday();
    expect(screen.queryByText('+1 rep')).not.toBeInTheDocument();
  });

  it('opens an exercise at the level of that day', async () => {
    const { asked, user } = renderToday({ dayIdx: 1 });
    await user.click(row('Diamond push-up'));
    expect(asked).toStrictEqual(['exercise pushup ' + currentLevel(defaultState(), 'pushup').id]);
  });
});

describe('opening an item of the plan', () => {
  it('opens an exercise at its level', async () => {
    const { asked, user } = renderToday();
    await user.click(row('Diamond push-up'));
    expect(asked).toStrictEqual(['exercise pushup undefined']);
  });

  it('opens a locked exercise', async () => {
    const { asked, user } = renderToday();
    await user.click(row('Pull-up'));
    expect(asked).toStrictEqual(['exercise pullup undefined']);
  });

  it('opens a warm-up item', async () => {
    const { asked, user } = renderToday();
    await user.click(row('Squat sky reaches'));
    expect(asked).toStrictEqual(['warmup sky']);
  });
});
