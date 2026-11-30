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
import type { AppStore, Ask } from '../../../src/app/store.ts';

// WHY: a stand in for the app shell, which saves each change, passes events to the workout and
// runs the answer of a confirmation.
const renderSheets = () => {
  const store = createAppStore(initialState(defaultState()));
  const answers: unknown[] = [];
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
    startOver: () => {
      answers.push('startOver');
    },
    deleteSession: (id) => {
      answers.push(['deleteSession', id]);
    },
    finishWorkout: () => {
      answers.push('finishWorkout');
    },
    leaveWorkout: () => {
      answers.push('leaveWorkout');
    },
    discardWorkout: () => {
      answers.push('discardWorkout');
    },
  };
  render(
    <AppStoreProvider store={store}>
      <Sheets shell={shell} />
    </AppStoreProvider>
  );
  return { store, answers, user: userEvent.setup() };
};
const startWorkout = (store: AppStore) => {
  act(() => {
    store.dispatch({
      type: 'workoutStarted',
      workout: start(store.getState().data, Date.now()),
      now: Date.now(),
    });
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
const ask = (store: AppStore, question: Ask) => {
  act(() => {
    store.dispatch({ type: 'sheet', sheet: { kind: 'confirm', ask: question } });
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

  it('ask before deleting everything', () => {
    const { store } = renderSheets();
    ask(store, { kind: 'startOver' });
    expect(screen.getByRole('dialog', { name: 'Delete everything?' })).toBeInTheDocument();
  });

  it('delete everything once confirmed', async () => {
    const { store, answers, user } = renderSheets();
    ask(store, { kind: 'startOver' });
    await user.click(screen.getByRole('button', { name: 'Delete everything' }));
    expect(answers).toStrictEqual(['startOver']);
  });

  it('delete the workout the confirmation names', async () => {
    const { store, answers, user } = renderSheets();
    ask(store, { kind: 'deleteSession', id: 's1', keptLevelUps: false });
    await user.click(screen.getByRole('button', { name: 'Delete workout' }));
    expect(answers).toStrictEqual([['deleteSession', 's1']]);
  });

  it('say that the level ups of a deleted workout stay', () => {
    const { store } = renderSheets();
    ask(store, { kind: 'deleteSession', id: 's1', keptLevelUps: true });
    expect(screen.getByText(/Level-ups it caused stay\./)).toBeInTheDocument();
  });

  it('close a confirmation that is cancelled', async () => {
    const { store, user } = renderSheets();
    ask(store, { kind: 'startOver' });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('offer to save the sets done when leaving a workout', async () => {
    const { store, answers, user } = renderSheets();
    ask(store, { kind: 'leaveWorkout', logged: true });
    await user.click(screen.getByRole('button', { name: 'Save and finish' }));
    expect(answers).toStrictEqual(['finishWorkout']);
  });

  it('offer to continue later a workout with sets done', async () => {
    const { store, answers, user } = renderSheets();
    ask(store, { kind: 'leaveWorkout', logged: true });
    await user.click(screen.getByRole('button', { name: 'Leave and continue later' }));
    expect(answers).toStrictEqual(['leaveWorkout']);
  });

  it('offer nothing to save when leaving a workout with no sets', () => {
    const { store } = renderSheets();
    ask(store, { kind: 'leaveWorkout', logged: false });
    expect(screen.queryByRole('button', { name: 'Save and finish' })).not.toBeInTheDocument();
  });

  it('leave a workout with no sets', async () => {
    const { store, answers, user } = renderSheets();
    ask(store, { kind: 'leaveWorkout', logged: false });
    await user.click(screen.getByRole('button', { name: 'Leave workout' }));
    expect(answers).toStrictEqual(['leaveWorkout']);
  });

  it('discard the workout', async () => {
    const { store, answers, user } = renderSheets();
    ask(store, { kind: 'leaveWorkout', logged: true });
    await user.click(screen.getByRole('button', { name: 'Discard workout' }));
    expect(answers).toStrictEqual(['discardWorkout']);
  });

  it('go back to the workout', async () => {
    const { store, user } = renderSheets();
    ask(store, { kind: 'leaveWorkout', logged: true });
    await user.click(screen.getByRole('button', { name: 'Continue workout' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
