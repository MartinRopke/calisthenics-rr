import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { BarChart } from '../../../src/shared/index.ts';

const BARS = [
  { value: 10, label: '02/03', caption: 'Monday: 10 reps', up: false },
  { value: 15, label: '04/03', caption: 'Wednesday: 15 reps', up: false },
  { value: 24, label: '06/03', caption: 'Friday: 24 reps', up: true },
];

const renderChart = () => {
  render(<BarChart items={BARS} label="Total per workout for Squat" height={96} />);
  return userEvent.setup();
};

describe('the bar chart', () => {
  it('names the chart', () => {
    renderChart();
    expect(screen.getByRole('group', { name: 'Total per workout for Squat' })).toBeInTheDocument();
  });

  it('draws one bar per item, named by its caption', () => {
    renderChart();
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toStrictEqual([
      'Monday: 10 reps',
      'Wednesday: 15 reps',
      'Friday: 24 reps',
    ]);
  });

  it('shows the caption of the last bar before any is picked', () => {
    renderChart();
    expect(screen.getByText('Friday: 24 reps')).toBeInTheDocument();
  });

  it('picks no bar at first', () => {
    renderChart();
    expect(screen.queryAllByRole('button', { pressed: true })).toStrictEqual([]);
  });

  it('shows the caption of a tapped bar and marks it picked', async () => {
    const user = renderChart();
    await user.click(screen.getByRole('button', { name: 'Monday: 10 reps' }));
    expect(screen.getByText('Monday: 10 reps')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Monday: 10 reps' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('moves the pick to the last bar tapped', async () => {
    const user = renderChart();
    await user.click(screen.getByRole('button', { name: 'Monday: 10 reps' }));
    await user.click(screen.getByRole('button', { name: 'Wednesday: 15 reps' }));
    expect(screen.getAllByRole('button', { pressed: true })).toStrictEqual([
      screen.getByRole('button', { name: 'Wednesday: 15 reps' }),
    ]);
  });

  it('picks a bar with Enter', async () => {
    const user = renderChart();
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Monday: 10 reps' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('picks a bar with the space bar', async () => {
    const user = renderChart();
    await user.tab();
    await user.tab();
    await user.keyboard(' ');
    expect(screen.getByText('Wednesday: 15 reps')).toBeInTheDocument();
  });

  it('shows the value over the last bar only', () => {
    renderChart();
    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.queryByText('10')).not.toBeInTheDocument();
  });

  it('labels each bar', () => {
    renderChart();
    expect(screen.getByText('02/03')).toBeInTheDocument();
  });
});
