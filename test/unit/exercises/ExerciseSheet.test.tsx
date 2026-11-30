import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { ExerciseSheet } from '../../../src/exercises/ui.ts';
import type { Slot } from '../../../src/exercises/index.ts';
import type { ExerciseRecord, ExerciseSheetShell } from '../../../src/exercises/ui.ts';
import { defaultState } from '../../../src/history/index.ts';

// WHY: a stand in for the app shell, which changes the level in the history and closes the sheet. It
// records each request.
const renderSheet = ({
  slot = 'pushup',
  previewId = '',
  inWorkout = false,
  locked = false,
  records = [],
}: {
  slot?: Slot;
  previewId?: string;
  inWorkout?: boolean;
  locked?: boolean;
  records?: readonly ExerciseRecord[];
} = {}) => {
  const asked: string[] = [];
  const shell: ExerciseSheetShell = {
    pickLevel: (s, i) => asked.push('level ' + s + ' ' + String(i)),
    pickPath: (s, path) => asked.push('path ' + s + ' ' + path),
    close: () => asked.push('close'),
  };
  render(
    <ExerciseSheet
      state={defaultState()}
      slot={slot}
      previewId={previewId}
      inWorkout={inWorkout}
      locked={locked}
      records={records}
      shell={shell}
    />
  );
  return { asked, user: userEvent.setup() };
};
const ladder = () => screen.getByRole('group', { name: 'Progression ladder' });
const level = (name: string | RegExp) => within(ladder()).getByRole('button', { name });

describe('the exercise sheet', () => {
  // WHY: the first test of a file also pays for loading React and jsdom, so it asks the cheapest
  // query to stay inside the time budget.
  it('says what the exercise trains', () => {
    renderSheet();
    expect(
      screen.getByText('Push-up. Works chest, front shoulders and triceps, with a tight core.')
    ).toBeInTheDocument();
  });

  it('is a dialog named after the current level', () => {
    renderSheet();
    expect(screen.getByRole('dialog', { name: 'Diamond push-up' })).toBeInTheDocument();
  });

  it('lists the form cues of the level', () => {
    renderSheet();
    expect(
      screen.getByText('Hands together, thumbs and index fingers touching')
    ).toBeInTheDocument();
  });

  it('adds the form cues of every level after those of the level', () => {
    renderSheet();
    expect(screen.getByRole('heading', { name: 'Form for every level' })).toBeInTheDocument();
  });

  it('shows the form cues of every level when the level has none of its own', () => {
    renderSheet({ previewId: 'pushup.full' });
    expect(screen.getByText('Lower until the chest almost touches the floor')).toBeInTheDocument();
  });

  it('says what equipment the level needs', () => {
    renderSheet({ previewId: 'pushup.inc' });
    expect(screen.getByText('Needs: table, bench or another sturdy surface')).toBeInTheDocument();
  });

  it('shows the note of a level that has one', () => {
    renderSheet({ slot: 'dip' });
    expect(screen.getByText(/^The dip page asks you to work up to 1 minute/)).toBeInTheDocument();
  });

  it('links to more videos on YouTube', () => {
    renderSheet();
    expect(screen.getByRole('link', { name: 'More videos on YouTube' })).toHaveAttribute(
      'href',
      'https://www.youtube.com/results?search_query=diamond%20push%20up%20tutorial'
    );
  });

  it('links to the guide on the wiki', () => {
    renderSheet();
    expect(
      screen.getByRole('link', { name: 'Guide on the r/bodyweightfitness wiki' })
    ).toHaveAttribute('href', 'https://www.reddit.com/r/bodyweightfitness/wiki/exercises/pushup');
  });

  it('marks the current level on the ladder', () => {
    renderSheet();
    expect(level('Diamond push-up · now')).toBeInTheDocument();
  });

  it('asks to switch to the level tapped', async () => {
    const { asked, user } = renderSheet();
    await user.click(level('Full push-up'));
    expect(asked).toStrictEqual(['level pushup 2']);
  });

  it('locks the ladder once sets of the exercise were done in the workout', () => {
    renderSheet({ inWorkout: true, locked: true });
    expect(level('Full push-up')).toBeDisabled();
  });

  it('says why the ladder is locked', () => {
    renderSheet({ inWorkout: true, locked: true });
    expect(screen.getByText(/^You already did sets of this exercise today/)).toBeInTheDocument();
  });

  it('offers the variations of an exercise that has several', async () => {
    const { asked, user } = renderSheet({ slot: 'core_ae' });
    const variation = screen.getByRole('group', { name: 'Variation' });
    await user.click(within(variation).getByRole('button', { name: 'Hanging leg raises' }));
    expect(asked).toStrictEqual(['path core_ae hlr']);
  });

  it('marks the variation in use', () => {
    renderSheet({ slot: 'core_ae' });
    const variation = screen.getByRole('group', { name: 'Variation' });
    expect(within(variation).getByRole('button', { name: 'Plank and rollouts' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('offers no variations during a workout', () => {
    renderSheet({ slot: 'core_ae', inWorkout: true });
    expect(screen.queryByRole('group', { name: 'Variation' })).not.toBeInTheDocument();
  });

  it('lists the recent records of the exercise', () => {
    renderSheet({
      records: [{ date: '2026-03-02', name: 'Diamond push-up', kind: 'reps', sets: [5, 5, 4] }],
    });
    expect(screen.getByText('02/03 · Diamond push-up · 5 · 5 · 4')).toBeInTheDocument();
  });

  it('previews a future level without its ladder, since only a workout changes the level', () => {
    renderSheet({ previewId: 'pushup.ppu' });
    expect(screen.queryByRole('group', { name: 'Progression ladder' })).not.toBeInTheDocument();
  });

  it('says a preview changes nothing', () => {
    renderSheet({ previewId: 'pushup.ppu' });
    expect(screen.getByText(/^This is a preview of a future workout\./)).toBeInTheDocument();
  });

  it('shows no records on a preview', () => {
    renderSheet({
      previewId: 'pushup.ppu',
      records: [{ date: '2026-03-02', name: 'Diamond push-up', kind: 'reps', sets: [5, 5, 4] }],
    });
    expect(screen.queryByRole('heading', { name: 'Recent records' })).not.toBeInTheDocument();
  });

  it('closes with its button', async () => {
    const { asked, user } = renderSheet();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(asked).toStrictEqual(['close']);
  });
});
