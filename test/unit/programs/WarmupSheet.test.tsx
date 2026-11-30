import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { WARMUP, WARMUP_EXTRAS } from '../../../src/programs/index.ts';
import { WarmupSheet } from '../../../src/programs/ui.ts';
import type { WarmupItem } from '../../../src/programs/index.ts';

const item = (list: readonly WarmupItem[], id: string): WarmupItem => {
  const found = list.find((w) => w.id === id);
  if (!found) throw new Error('No warm-up item ' + id);
  return found;
};
const SHOULDER = item(WARMUP, 'shoulder');

const renderSheet = (shown: WarmupItem = SHOULDER) => {
  const asked: string[] = [];
  render(<WarmupSheet item={shown} onClose={() => asked.push('close')} />);
  return { asked, user: userEvent.setup() };
};

describe('the warm-up sheet', () => {
  // WHY: the first test of a file also pays for loading React and jsdom, so it asks the cheapest
  // query to stay inside the time budget.
  it('says how much of the item to do', () => {
    renderSheet();
    expect(screen.getByText('Warm-up. 5 to 10 reps.')).toBeInTheDocument();
  });

  it('is a dialog named after the item', () => {
    renderSheet();
    expect(screen.getByRole('dialog', { name: "Yuri's shoulder band warmup" })).toBeInTheDocument();
  });

  it('says what equipment the item needs', () => {
    renderSheet();
    expect(screen.getByText('Needs: resistance band or a t-shirt')).toBeInTheDocument();
  });

  it('lists how to do it', () => {
    renderSheet();
    expect(
      screen.getByText(
        'Take the band over your head to behind your body and come back the same way'
      )
    ).toBeInTheDocument();
  });

  it('shows the video of the item', () => {
    renderSheet();
    expect(screen.getByTitle("Yuri's Shoulder Band Warmup")).toBeInTheDocument();
  });

  it('has no video section for an item without a video search', () => {
    renderSheet(item(WARMUP_EXTRAS, 'x_squat'));
    expect(screen.queryByRole('heading', { name: 'Video' })).not.toBeInTheDocument();
  });

  it('closes with its button', async () => {
    const { asked, user } = renderSheet();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(asked).toStrictEqual(['close']);
  });
});
