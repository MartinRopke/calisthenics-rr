import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { LADDERS } from '../../../src/exercises/index.ts';
import { Video, VideoChoice } from '../../../src/exercises/ui.ts';
import type { Ladder, Level, Slot } from '../../../src/exercises/index.ts';

const TITLE = 'Diamond Pushups Explained (Most People Do These Wrong)';
const ladders: Readonly<Record<Slot, Ladder>> = LADDERS;
const level = (slot: Slot, id: string): Level => {
  const found = Object.values(ladders[slot].paths)
    .flatMap((path) => path.levels)
    .find((l) => l.id === id);
  if (!found) throw new Error('No level ' + id);
  return found;
};
const ROW = level('row', 'row.inc');

describe('the video box', () => {
  it('names the video and its channel under the player', () => {
    render(<Video videoKey="pushup.dia" query="Diamond push-up tutorial" />);
    expect(screen.getByText(TITLE + ' · Colossus Fitness')).toBeInTheDocument();
  });

  it('offers to open the video on YouTube in case the player does not load', () => {
    render(<Video videoKey="pushup.dia" query="Diamond push-up tutorial" />);
    expect(
      screen.getByRole('link', { name: 'Video not loading? Open on YouTube' })
    ).toHaveAttribute('href', 'https://www.youtube.com/watch?v=l02EZAm-qn0');
  });

  it('offers a YouTube search when there is no video', () => {
    render(<Video videoKey="none" query="Plank tutorial" />);
    expect(screen.getByRole('link', { name: 'Search for a video on YouTube' })).toHaveAttribute(
      'href',
      'https://www.youtube.com/results?search_query=Plank%20tutorial'
    );
  });

  it('marks the player as loaded, which hides the YouTube link', () => {
    render(<Video videoKey="pushup.dia" query="Diamond push-up tutorial" />);
    fireEvent.load(screen.getByTitle(TITLE));
    expect(screen.getByTitle(TITLE)).toHaveClass('ok');
  });
});

describe('the video of a level with home setups', () => {
  const options = () => screen.getByRole('group', { name: 'Equipment options' });

  it('starts on the standard setup', () => {
    render(<VideoChoice level={ROW} />);
    expect(within(options()).getByRole('button', { name: 'Low bar or rings' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('shows the video of the setup picked', async () => {
    const user = userEvent.setup();
    render(<VideoChoice level={ROW} />);
    await user.click(within(options()).getByRole('button', { name: 'Table' }));
    expect(
      screen.getByTitle('Inverted row at home, no gym, no equipment, just a table.')
    ).toBeInTheDocument();
  });

  it('marks the setup picked', async () => {
    const user = userEvent.setup();
    render(<VideoChoice level={ROW} />);
    await user.click(within(options()).getByRole('button', { name: 'Table' }));
    expect(within(options()).getByRole('button', { name: 'Low bar or rings' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('searches YouTube for a setup with no video of its own', async () => {
    const user = userEvent.setup();
    render(<VideoChoice level={level('dip', 'dip.neg')} />);
    await user.click(within(options()).getByRole('button', { name: 'Two chairs' }));
    expect(screen.getByRole('link', { name: 'Search for a video on YouTube' })).toHaveAttribute(
      'href',
      expect.stringContaining('two%20chairs')
    );
  });

  it('offers no setups for a level without them', () => {
    render(<VideoChoice level={level('pushup', 'pushup.vert')} />);
    expect(screen.queryByRole('group', { name: 'Equipment options' })).not.toBeInTheDocument();
  });
});
