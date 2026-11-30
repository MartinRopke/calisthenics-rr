import { describe, expect, it } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { start } from '../../../src/workout/index.ts';
import type { WorkoutEvent } from '../../../src/workout/index.ts';
import { defaultState } from '../../../src/history/index.ts';
import { AppStoreProvider } from '../../../src/app/AppStore.tsx';
import { Sheets } from '../../../src/app/Sheets.tsx';
import type { SheetShell } from '../../../src/app/Sheets.tsx';
import { createAppStore, initialState } from '../../../src/app/store.ts';
import type { AppStore, ConfirmButton } from '../../../src/app/store.ts';

// WHY: a stand in for app.js, which saves each change, passes events to the workout and runs the
// buttons of a confirmation.
const renderSheets = () => {
  const store = createAppStore(initialState(defaultState()));
  const confirmed: ConfirmButton[] = [];
  const page = { locked: false };
  const shell: SheetShell = {
    change: (change) => {
      store.dispatch({ type: 'historyChanged', data: change(store.getState().data) });
      return store.getState().data;
    },
    send: (event: WorkoutEvent) => {
      store.dispatch({ type: 'workoutEvent', event, now: Date.now(), quiet: false });
    },
    close: () => {
      store.dispatch({ type: 'sheet', sheet: null });
    },
    confirm: (button) => {
      confirmed.push(button);
    },
    lockPage: (locked) => {
      page.locked = locked;
    },
  };
  render(
    <AppStoreProvider store={store}>
      <Sheets shell={shell} />
    </AppStoreProvider>
  );
  return { store, confirmed, page, user: userEvent.setup() };
};
const startWorkout = (store: AppStore) => {
  act(() => {
    store.dispatch({ type: 'workoutStarted', workout: start(store.getState().data, Date.now()) });
    store.dispatch({
      type: 'workoutEvent',
      event: { type: 'begin' },
      now: Date.now(),
      quiet: false,
    });
  });
};
const openExercise = (store: AppStore, slot: 'pushup' | 'squat', ctx: 'home' | 'workout') => {
  act(() => {
    store.dispatch({ type: 'sheet', sheet: { kind: 'exercise', slot, ctx, lvlId: '' } });
  });
};
const ladderButton = (name: string) =>
  within(screen.getByRole('group', { name: 'Progression ladder' })).getByRole('button', { name });

describe('the sheets of the app', () => {
  // WHY: the first test of a file also pays for loading React and jsdom, so it asks the cheapest
  // query to stay inside the time budget.
  it('show the exercise sheet the store asks for', () => {
    const { store } = renderSheets();
    openExercise(store, 'pushup', 'home');
    expect(screen.getByText('Diamond push-up · now')).toBeInTheDocument();
  });

  it('show nothing when no sheet is open', () => {
    renderSheets();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('save the level picked on the ladder', async () => {
    const { store, user } = renderSheets();
    openExercise(store, 'pushup', 'home');
    await user.click(ladderButton('Full push-up'));
    expect(store.getState().data.levels.pushup.idx).toBe(2);
  });

  it('keep the focus on the level picked', async () => {
    const { store, user } = renderSheets();
    openExercise(store, 'pushup', 'home');
    await user.click(ladderButton('Full push-up'));
    expect(ladderButton('Full push-up · now')).toHaveFocus();
  });

  it('save the variation picked', async () => {
    const { store, user } = renderSheets();
    act(() => {
      store.dispatch({
        type: 'sheet',
        sheet: { kind: 'exercise', slot: 'core_ae', ctx: 'home', lvlId: '' },
      });
    });
    await user.click(screen.getByRole('button', { name: 'Hanging leg raises' }));
    expect(store.getState().data.levels.core_ae.path).toBe('hlr');
  });

  it('change the level in the workout in progress too', async () => {
    const { store, user } = renderSheets();
    startWorkout(store);
    openExercise(store, 'pushup', 'workout');
    await user.click(ladderButton('Full push-up'));
    expect(store.getState().workout?.logged.pushup?.level.name).toBe('Full push-up');
  });

  it('lock the ladder once sets of the exercise were done in the workout', () => {
    const { store } = renderSheets();
    startWorkout(store);
    act(() => {
      store.dispatch({
        type: 'workoutEvent',
        event: { type: 'hit' },
        now: Date.now(),
        quiet: false,
      });
    });
    openExercise(store, 'squat', 'workout');
    expect(ladderButton('Split squat')).toBeDisabled();
  });

  it('show the warm-up sheet the store asks for', () => {
    const { store } = renderSheets();
    act(() => {
      store.dispatch({ type: 'sheet', sheet: { kind: 'warm', id: 'shoulder' } });
    });
    expect(screen.getByRole('dialog', { name: "Yuri's shoulder band warmup" })).toBeInTheDocument();
  });

  it('close the sheet with its button', async () => {
    const { store, user } = renderSheets();
    openExercise(store, 'pushup', 'home');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ask the shell to run the button of a confirmation', async () => {
    const { store, confirmed, user } = renderSheets();
    const button = { label: 'Delete workout', act: 'sess-del-do', id: 's1' };
    act(() => {
      store.dispatch({
        type: 'sheet',
        sheet: { kind: 'confirm', title: 'Delete this workout?', text: 'Sure?', buttons: [button] },
      });
    });
    await user.click(screen.getByRole('button', { name: 'Delete workout' }));
    expect(confirmed).toStrictEqual([button]);
  });

  it('lock the page under an open sheet', () => {
    const { store, page } = renderSheets();
    openExercise(store, 'pushup', 'home');
    expect(page.locked).toBe(true);
  });

  it('free the page once the sheet closes', () => {
    const { store, page } = renderSheets();
    openExercise(store, 'pushup', 'home');
    act(() => {
      store.dispatch({ type: 'sheet', sheet: null });
    });
    expect(page.locked).toBe(false);
  });

  it('keep the page locked when the sheet closes over a workout', () => {
    const { store, page } = renderSheets();
    startWorkout(store);
    openExercise(store, 'pushup', 'workout');
    act(() => {
      store.dispatch({ type: 'sheet', sheet: null });
    });
    expect(page.locked).toBe(true);
  });
});
