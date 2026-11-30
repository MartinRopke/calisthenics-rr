import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { defaultState } from '../../../src/history/index.ts';
import { AppStoreProvider } from '../../../src/app/AppStore.tsx';
import { Screens } from '../../../src/app/ScreenRoot.tsx';
import type { Shells } from '../../../src/app/ScreenRoot.tsx';
import { createAppStore, initialState } from '../../../src/app/store.ts';

const NOTHING = () => undefined;

// WHY: a stand in for app.js, which keeps the open tab in the store.
const renderScreens = () => {
  const store = createAppStore(initialState(defaultState()));
  const shells: Shells = {
    pickTab: (tab) => {
      store.dispatch({ type: 'tab', tab });
    },
    today: {
      start: NOTHING,
      resume: NOTHING,
      discardDraft: NOTHING,
      pickDay: NOTHING,
      openExercise: NOTHING,
      openWarmup: NOTHING,
    },
    progress: { pickSection: NOTHING, askDeleteSession: NOTHING },
    settings: {
      change: (change) => change(store.getState().data),
      toast: NOTHING,
      testSound: () => null,
      askStartOver: NOTHING,
    },
    sheet: {
      change: (change) => change(store.getState().data),
      send: NOTHING,
      close: NOTHING,
      confirm: NOTHING,
      lockPage: NOTHING,
    },
  };
  render(
    <AppStoreProvider store={store}>
      <Screens shells={shells} />
    </AppStoreProvider>
  );
  return userEvent.setup();
};
const tab = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('button', { name });

describe('the screens of the app', () => {
  it('open on Today', () => {
    renderScreens();
    expect(screen.getByRole('heading', { level: 1, name: 'Today' })).toBeInTheDocument();
  });

  it('show the section picked in the tab bar', async () => {
    const user = renderScreens();
    await user.click(tab('Progress'));
    expect(screen.getByRole('heading', { level: 1, name: 'Progress' })).toBeInTheDocument();
  });

  it('mark the open section in the tab bar', async () => {
    const user = renderScreens();
    await user.click(tab('Settings'));
    expect(tab('Settings')).toHaveAttribute('aria-current', 'page');
  });
});
