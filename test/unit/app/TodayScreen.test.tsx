import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { start } from '../../../src/workout/index.ts';
import { defaultState } from '../../../src/history/index.ts';
import type { TodayShell } from '../../../src/history/ui.ts';
import { AppStoreProvider } from '../../../src/app/AppStore.tsx';
import { TodayScreen } from '../../../src/app/TodayScreen.tsx';
import { createAppStore, initialState } from '../../../src/app/store.ts';

const NOTHING = () => undefined;
const SHELL: TodayShell = {
  start: NOTHING,
  resume: NOTHING,
  discardDraft: NOTHING,
  pickDay: NOTHING,
  openExercise: NOTHING,
  openWarmup: NOTHING,
};

const renderScreen = () => {
  const store = createAppStore(initialState(defaultState()));
  render(
    <AppStoreProvider store={store}>
      <TodayScreen shell={SHELL} />
    </AppStoreProvider>
  );
  return store;
};
const resume = () => screen.queryByRole('button', { name: 'Continue workout' });

describe('the Today screen in the app', () => {
  // WHY: the first test of a file also pays for loading React and jsdom, so it asks the cheapest
  // query to stay inside the time budget.
  it('offers to resume a workout the shell saved', () => {
    const store = renderScreen();
    act(() => {
      store.dispatch({ type: 'draftChanged', hasDraft: true });
    });
    expect(screen.getByText('Continue workout')).toBeInTheDocument();
  });

  it('offers no resume under the open workout', () => {
    const store = renderScreen();
    act(() => {
      store.dispatch({ type: 'draftChanged', hasDraft: true });
      store.dispatch({
        type: 'workoutStarted',
        workout: start(defaultState(), Date.now()),
        now: Date.now(),
      });
    });
    expect(resume()).not.toBeInTheDocument();
  });

  it('shows the day the store holds', () => {
    const store = renderScreen();
    act(() => {
      store.dispatch({ type: 'pickDay', dayIdx: 1 });
    });
    expect(screen.getByText(/^Preview\./)).toBeInTheDocument();
  });

  it('redraws when the history changes', () => {
    const store = renderScreen();
    act(() => {
      store.dispatch({
        type: 'historyChanged',
        data: { ...defaultState(), sessions: [{ id: 's1', date: '2026-03-02', entries: {} }] },
      });
    });
    expect(screen.getByText('Last workout: Mon, Mar 2')).toBeInTheDocument();
  });
});
