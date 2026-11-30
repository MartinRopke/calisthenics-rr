import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { defaultState } from '../../../src/history/index.ts';
import { Progress } from '../../../src/history/ui.ts';
import type { State } from '../../../src/history/index.ts';
import type { ProgressSection, ProgressShell } from '../../../src/history/ui.ts';
import { finish, mkW } from '../finished-workouts.ts';

const TODAY = '2026-03-04'; // WHY: a Wednesday.

// WHY: a history with one finished workout of 30 minutes per date, each logging the given sets.
const withWorkouts = (...days: readonly [string, Parameters<typeof mkW>[1]][]): State => {
  const state = defaultState();
  days.forEach(([date, sets]) => finish(state, mkW(state, sets), date, 1800));
  return state;
};

// WHY: a stand in for the app shell, which keeps the open section in the store and asks before deleting.
const renderProgress = ({
  data = defaultState(),
  section = 'overview',
}: { data?: State; section?: ProgressSection } = {}) => {
  const sections: ProgressSection[] = [];
  const deletes: string[] = [];
  const asked = { sections, deletes };
  const shell: ProgressShell = {
    pickSection: (picked) => asked.sections.push(picked),
    askDeleteSession: (id) => asked.deletes.push(id),
  };
  render(<Progress data={data} today={TODAY} section={section} shell={shell} />);
  return { asked, user: userEvent.setup() };
};

// WHY: a number and its word sit in separate elements, so the stat is found by its whole text.
const stat = (text: string) => screen.getByText((_, el) => el?.textContent === text);

describe('the Progress screen', () => {
  it('marks the open section', () => {
    renderProgress({ section: 'history' });
    expect(screen.getByRole('button', { name: 'History' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Overview' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('asks the shell to open the section tapped', async () => {
    const { asked, user } = renderProgress();
    await user.click(screen.getByRole('button', { name: 'History' }));
    expect(asked.sections).toStrictEqual(['history']);
  });
});

describe('the Progress overview', () => {
  it('counts no workouts in a new history', () => {
    renderProgress();
    expect(stat('0workouts')).toBeInTheDocument();
  });

  it('counts one workout in the singular', () => {
    renderProgress({ data: withWorkouts(['2026-03-02', { pushup: [5, 5, 5] }]) });
    expect(stat('1workout')).toBeInTheDocument();
  });

  it('counts the level ups', () => {
    renderProgress({
      data: withWorkouts(['2026-03-02', { pushup: [8, 8, 8] }], ['2026-03-04', { row: [8, 8, 8] }]),
    });
    expect(stat('2level ups')).toBeInTheDocument();
  });

  it('counts one level up in the singular', () => {
    renderProgress({ data: withWorkouts(['2026-03-02', { pushup: [8, 8, 8] }]) });
    expect(stat('1level up')).toBeInTheDocument();
  });

  it('shows the streak of weeks that met the goal', () => {
    const three = { pushup: [5, 5, 5] };
    renderProgress({
      data: withWorkouts(['2026-02-23', three], ['2026-02-25', three], ['2026-02-27', three]),
    });
    expect(stat('1week streak')).toBeInTheDocument();
  });

  it('draws a day for this week and each of the 7 earlier weeks', () => {
    renderProgress();
    expect(screen.getAllByRole('img', { name: /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) / })).toHaveLength(
      7 * 8
    );
  });

  it('says which days had a workout, which is today and which are still ahead', () => {
    renderProgress({ data: withWorkouts(['2026-03-02', { pushup: [5, 5, 5] }]) });
    expect(screen.getByRole('img', { name: 'Mon 02/03: workout done' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Tue 03/03: no workout' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Wed 04/03: no workout yet' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Fri 06/03: not yet' })).toBeInTheDocument();
  });

  it('says how many workouts are left to reach the weekly goal', () => {
    renderProgress({ data: withWorkouts(['2026-03-02', { pushup: [5, 5, 5] }]) });
    expect(screen.getByText('1/3')).toBeInTheDocument();
    expect(screen.getByText('2 more to reach the weekly goal')).toBeInTheDocument();
  });

  it('celebrates the weekly goal at 3 workouts', () => {
    const three = { pushup: [5, 5, 5] };
    renderProgress({
      data: withWorkouts(['2026-03-02', three], ['2026-03-04', three], ['2026-03-06', three]),
    });
    expect(screen.getByText('Weekly goal reached')).toBeInTheDocument();
  });

  it('marks earlier weeks that met the goal', () => {
    const three = { pushup: [5, 5, 5] };
    renderProgress({
      data: withWorkouts(['2026-02-23', three], ['2026-02-25', three], ['2026-02-27', three]),
    });
    expect(screen.getAllByText(/^\d\/3 ✓$/).map((el) => el.textContent)).toStrictEqual(['3/3 ✓']);
  });

  it('names each exercise at its current level, with the level number', () => {
    renderProgress();
    expect(screen.getByRole('heading', { name: 'Diamond push-up' })).toBeInTheDocument();
    expect(screen.getByText('Level 4 of 5')).toBeInTheDocument();
  });

  it('waits for the equipment of an exercise left out', () => {
    renderProgress();
    expect(screen.getByRole('heading', { name: 'Pull-up' })).toBeInTheDocument();
    expect(screen.getAllByText('Waiting for the equipment.')).toHaveLength(2);
  });

  it('says there are no records yet for an exercise never done', () => {
    renderProgress();
    expect(screen.getAllByText('No records yet. Do a workout to see your progress.')).toHaveLength(
      7
    );
  });

  it('draws a chart of the totals for an exercise done', () => {
    renderProgress({ data: withWorkouts(['2026-03-02', { pushup: [5, 5, 5] }]) });
    const chart = screen.getByRole('group', { name: 'Total per workout for Push-up' });
    expect(
      within(chart).getByRole('button', { name: '02/03 · Diamond push-up · 5 + 5 + 5 reps' })
    ).toBeInTheDocument();
  });

  it('draws the last 12 workouts of an exercise', () => {
    const days = Array.from({ length: 13 }, (_, i): [string, { pushup: number[] }] => [
      `2026-01-${String(i + 1).padStart(2, '0')}`,
      { pushup: [5] },
    ]);
    renderProgress({ data: withWorkouts(...days) });
    const chart = screen.getByRole('group', { name: 'Total per workout for Push-up' });
    expect(within(chart).getAllByRole('button')).toHaveLength(12);
    expect(within(chart).queryByText('01/01')).not.toBeInTheDocument();
  });

  it('captions a single set of one rep in the singular', () => {
    renderProgress({ data: withWorkouts(['2026-03-02', { pushup: [1] }]) });
    expect(
      screen.getByRole('button', { name: '02/03 · Diamond push-up · 1 rep' })
    ).toBeInTheDocument();
  });

  it('captions holds in seconds', () => {
    renderProgress({ data: withWorkouts(['2026-03-02', { core_ae: [10, 10, 10] }]) });
    expect(screen.getByRole('button', { name: /· 10 \+ 10 \+ 10 s$/ })).toBeInTheDocument();
  });

  it('captions a single hold in seconds', () => {
    renderProgress({ data: withWorkouts(['2026-03-02', { core_ae: [10] }]) });
    expect(screen.getByRole('button', { name: /· 10 s$/ })).toBeInTheDocument();
  });

  it('names the level reached in the caption of a level up', () => {
    renderProgress({ data: withWorkouts(['2026-03-02', { pushup: [8, 8, 8] }]) });
    expect(
      screen.getByRole('button', {
        name: '02/03 · Diamond push-up · 8 + 8 + 8 reps · moved up to Pseudo planche push-up',
      })
    ).toBeInTheDocument();
  });
});

describe('the Progress history', () => {
  it('says where the workouts will show up when there are none', () => {
    renderProgress({ section: 'history' });
    expect(screen.getByText('Workouts you finish show up here.')).toBeInTheDocument();
  });

  it('lists the workouts newest first', () => {
    renderProgress({
      section: 'history',
      data: withWorkouts(['2026-03-02', { pushup: [5, 5, 5] }], ['2026-03-04', { row: [5] }]),
    });
    expect(screen.getAllByText(/^\d\d\/\d\d$/).map((el) => el.textContent)).toStrictEqual([
      '04/03',
      '02/03',
    ]);
  });

  it('lists only the last 30 workouts', () => {
    const days = Array.from({ length: 31 }, (_, i): [string, { pushup: number[] }] => [
      `2026-01-${String(i + 1).padStart(2, '0')}`,
      { pushup: [5] },
    ]);
    renderProgress({ section: 'history', data: withWorkouts(...days) });
    expect(screen.getAllByRole('button', { name: 'Delete this workout' })).toHaveLength(30);
    expect(screen.queryByText('01/01')).not.toBeInTheDocument();
  });

  it('says how many exercises a workout had and how long it took', () => {
    renderProgress({
      section: 'history',
      data: withWorkouts(['2026-03-02', { pushup: [5, 5, 5], row: [5, 5, 5] }]),
    });
    expect(screen.getByText('2 exercises · 30 min')).toBeInTheDocument();
  });

  it('counts one exercise in the singular', () => {
    renderProgress({ section: 'history', data: withWorkouts(['2026-03-02', { pushup: [5] }]) });
    expect(screen.getByText('1 exercise · 30 min')).toBeInTheDocument();
  });

  it('leaves the length out when the workout has none', () => {
    const data = withWorkouts(['2026-03-02', { pushup: [5] }]);
    const entries = data.sessions[0]?.entries ?? {};
    renderProgress({
      section: 'history',
      data: { ...data, sessions: [{ id: 's1', date: '2026-03-02', entries }] },
    });
    expect(screen.getByText('1 exercise')).toBeInTheDocument();
  });

  it('lists each exercise of a workout in the workout order, with its sets', () => {
    renderProgress({
      section: 'history',
      data: withWorkouts(['2026-03-02', { pushup: [5, 5, 5], row: [5, 5, 4] }]),
    });
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toStrictEqual([
      'Incline row5 · 5 · 4',
      'Diamond push-up5 · 5 · 5',
    ]);
  });

  it('lists a hold in seconds', () => {
    renderProgress({
      section: 'history',
      data: withWorkouts(['2026-03-02', { core_ae: [20, 15] }]),
    });
    expect(screen.getByText('20 · 15 s')).toBeInTheDocument();
  });

  it('marks an exercise that moved up a level', () => {
    renderProgress({
      section: 'history',
      data: withWorkouts(['2026-03-02', { pushup: [8, 8, 8] }]),
    });
    expect(screen.getByRole('listitem')).toHaveTextContent('Diamond push-uplevel up8 · 8 · 8');
  });

  it('asks the shell before deleting a workout', async () => {
    const data = withWorkouts(['2026-03-02', { pushup: [5] }]);
    const { asked, user } = renderProgress({ section: 'history', data });
    await user.click(screen.getByText('02/03'));
    await user.click(screen.getByRole('button', { name: 'Delete this workout' }));
    expect(asked.deletes).toStrictEqual([data.sessions[0]?.id]);
  });
});
