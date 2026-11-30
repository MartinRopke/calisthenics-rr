import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { defaultState } from '../../../src/history/index.ts';
import type { Workout } from '../../../src/workout/index.ts';
import { AppStoreProvider } from '../../../src/app/AppStore.tsx';
import { App } from '../../../src/app/ScreenRoot.tsx';
import { createShell } from '../../../src/app/shell.ts';
import { createAppStore, initialState } from '../../../src/app/store.ts';

afterEach(() => {
  vi.useRealTimers();
});

// WHY: the real shell over stand ins for the browser: the draft kept in memory, a silent speaker
// and a wake lock that is never asked. The workout, the sheets and the toast go to the page body.
const renderApp = () => {
  const store = createAppStore(initialState(defaultState()));
  const drafts: { draft: Workout | null } = { draft: null };
  const shells = createShell({
    store,
    history: {
      save: () => Promise.resolve(),
      saveDraft: (w) => {
        drafts.draft = w;
      },
      clearDraft: () => {
        drafts.draft = null;
      },
      loadDraft: () => drafts.draft,
    },
    sounds: { play: () => undefined, wake: () => null, state: () => null },
    now: Date.now,
    scrollToTop: () => undefined,
  });
  const nothing = () => undefined;
  render(
    <AppStoreProvider store={store}>
      <App
        shells={shells}
        wakeLock={{ acquire: nothing, release: nothing }}
        targets={{ overlay: document.body, sheet: document.body, toast: document.body }}
      />
    </AppStoreProvider>
  );
  return { store, shells, user: userEvent.setup() };
};
const tab = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('button', { name });
const workout = () => screen.queryByRole('region', { name: 'Workout in progress' });

// WHY: the whole app is the heaviest first render of the suite, and it alone can pass the time
// budget of the first test under load. A render before the tests pays that cost outside them.
beforeAll(() => {
  renderApp();
  cleanup();
});

describe('the app', () => {
  it('opens on Today', () => {
    renderApp();
    expect(screen.getByRole('heading', { level: 1, name: 'Today' })).toBeInTheDocument();
  });

  it('shows the section picked in the tab bar', async () => {
    const { user } = renderApp();
    await user.click(tab('Progress'));
    expect(screen.getByRole('heading', { level: 1, name: 'Progress' })).toBeInTheDocument();
  });

  it('marks the open section in the tab bar', async () => {
    const { user } = renderApp();
    await user.click(tab('Settings'));
    expect(tab('Settings')).toHaveAttribute('aria-current', 'page');
  });

  it('shows the workout over the page once it starts', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Start workout' }));
    expect(workout()).toBeInTheDocument();
  });

  it('asks before leaving the workout', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Start workout' }));
    await user.click(screen.getByRole('button', { name: 'Leave workout' }));
    expect(screen.getByRole('dialog', { name: 'Leave workout?' })).toBeInTheDocument();
  });

  it('offers to continue a workout left for later', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Start workout' }));
    await user.click(screen.getByRole('button', { name: 'Leave workout' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Leave workout' })
    );
    expect(screen.getByRole('button', { name: 'Continue workout' })).toBeInTheDocument();
  });

  it('closes a sheet on Escape', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: /^Diamond push-up/ }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('counts the rest down on the screen', () => {
    vi.useFakeTimers();
    const { shells } = renderApp();
    act(() => {
      shells.today.start();
      shells.workout.send({ type: 'begin' });
      shells.workout.send({ type: 'hit' });
    });
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(within(workout() ?? document.body).getAllByText('1:00')).toHaveLength(2);
  });

  it('shows a toast for a while', () => {
    vi.useFakeTimers();
    const { shells } = renderApp();
    act(() => {
      shells.settings.toast('Backup copied');
    });
    act(() => {
      vi.advanceTimersByTime(2_200);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('keeps the page still under the workout', async () => {
    const { user } = renderApp();
    await user.click(screen.getByRole('button', { name: 'Start workout' }));
    expect(document.body).toHaveClass('no-scroll');
  });
});
