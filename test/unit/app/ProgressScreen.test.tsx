import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { defaultState } from '../../../src/history/index.ts';
import type { ProgressShell } from '../../../src/history/index.ts';
import { AppStoreProvider } from '../../../src/app/AppStore.tsx';
import { ProgressScreen } from '../../../src/app/ProgressScreen.tsx';
import { createAppStore, initialState } from '../../../src/app/store.ts';

// WHY: a stand in for the app shell, which keeps the open section in the store.
const renderScreen = () => {
  const store = createAppStore(initialState(defaultState()));
  const shell: ProgressShell = {
    pickSection: (progTab) => {
      store.dispatch({ type: 'progTab', progTab });
    },
    askDeleteSession: () => undefined,
  };
  render(
    <AppStoreProvider store={store}>
      <ProgressScreen shell={shell} />
    </AppStoreProvider>
  );
  return { store, user: userEvent.setup() };
};

describe('the Progress screen in the app', () => {
  it('opens on the overview', () => {
    renderScreen();
    expect(screen.getByText('Each exercise')).toBeInTheDocument();
  });

  it('opens the section the store holds', async () => {
    const { user } = renderScreen();
    await user.click(screen.getByRole('button', { name: 'History' }));
    expect(screen.getByText('Workouts you finish show up here.')).toBeInTheDocument();
  });

  it('redraws when the history changes', () => {
    const { store } = renderScreen();
    act(() => {
      store.dispatch({
        type: 'historyChanged',
        data: { ...defaultState(), sessions: [{ id: 's1', date: '2026-03-02', entries: {} }] },
      });
    });
    expect(screen.getByText('workout')).toBeInTheDocument();
  });
});
