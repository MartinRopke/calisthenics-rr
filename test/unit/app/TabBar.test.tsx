import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { TabBar } from '../../../src/app/TabBar.tsx';
import type { Tab } from '../../../src/app/store.ts';

const renderTabBar = (tab: Tab) => {
  const picked: Tab[] = [];
  render(<TabBar tab={tab} pickTab={(t) => picked.push(t)} />);
  return { picked, user: userEvent.setup() };
};
const tabs = () => within(screen.getByRole('navigation', { name: 'Sections' }));

describe('the tab bar', () => {
  it('offers the three sections in order', () => {
    renderTabBar('today');
    expect(
      tabs()
        .getAllByRole('button')
        .map((b) => b.textContent)
    ).toStrictEqual(['Today', 'Progress', 'Settings']);
  });

  it('marks only the open section as the current page', () => {
    renderTabBar('progress');
    expect(tabs().getByRole('button', { name: 'Progress' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(tabs().getByRole('button', { name: 'Today' })).not.toHaveAttribute('aria-current');
  });

  it('opens the section tapped', async () => {
    const { picked, user } = renderTabBar('today');
    await user.click(tabs().getByRole('button', { name: 'Settings' }));
    expect(picked).toStrictEqual(['settings']);
  });
});
