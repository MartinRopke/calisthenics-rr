import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { backupText, defaultState } from '../../../src/history/index.ts';
import type { SyncStatus } from '../../../src/history/index.ts';
import { AppStoreProvider } from '../../../src/app/AppStore.tsx';
import { Settings } from '../../../src/app/Settings.tsx';
import type { SettingsShell } from '../../../src/app/Settings.tsx';
import { createAppStore, initialState } from '../../../src/app/store.ts';
import type { History } from '../../../src/app/store.ts';

const ONE_WORKOUT = backupText({
  ...defaultState(),
  sessions: [{ id: 's1', date: '2026-11-16', entries: {} }],
});

// WHY: a stand in for the app shell, which saves each change and shows each message in its toast.
const renderSettings = ({
  data = defaultState(),
  sync = 'file',
  sound = 'running',
}: { data?: History; sync?: SyncStatus; sound?: string | null } = {}) => {
  const store = createAppStore({ ...initialState(data), sync });
  const toasts: string[] = [];
  const asked = { startOver: 0 };
  const shell: SettingsShell = {
    change: (change) => {
      store.dispatch({ type: 'historyChanged', data: change(store.getState().data) });
      return store.getState().data;
    },
    toast: (text) => toasts.push(text),
    testSound: () => sound,
    askStartOver: () => {
      asked.startOver += 1;
    },
  };
  render(
    <AppStoreProvider store={store}>
      <Settings shell={shell} />
    </AppStoreProvider>
  );
  return { store, toasts, asked, user: userEvent.setup() };
};

describe('the Settings screen', () => {
  it('says where the history is saved', () => {
    renderSettings({ sync: 'local' });
    expect(
      screen.getByText('No server file here: your data stays only in this browser.')
    ).toBeInTheDocument();
  });

  it('says so when saving to the file fails after the screen opened', () => {
    const { store } = renderSettings({ sync: 'file' });
    act(() => {
      store.dispatch({ type: 'syncChanged', sync: 'file-error' });
    });
    expect(
      screen.getByText('Could not save to the file. Your data stays in this browser.')
    ).toBeInTheDocument();
  });

  it('turns the pull-up bar on and says the pull-up joins the workout', async () => {
    const { user, toasts, store } = renderSettings();
    await user.click(screen.getByRole('switch', { name: 'I have a pull-up bar' }));
    expect(screen.getByRole('switch', { name: 'I have a pull-up bar' })).toBeChecked();
    expect(toasts).toStrictEqual(['Pull-up added to your workout']);
    expect(store.getState().data.settings.hasBar).toBe(true);
  });

  it('turns the rings on and says the rollouts can come', async () => {
    const { user, toasts, store } = renderSettings();
    await user.click(screen.getByRole('switch', { name: 'I have gymnastic rings' }));
    expect(toasts).toStrictEqual(['Rings on: the ring ab rollouts come after the plank']);
    expect(store.getState().data.settings.hasRings).toBe(true);
  });

  it('turns the band and anchor on and says the nordic curls can come', async () => {
    const { user, toasts, store } = renderSettings();
    await user.click(
      screen.getByRole('switch', { name: 'I have a band and a place to anchor my feet' })
    );
    expect(toasts).toStrictEqual(['Band on: the nordic curls come after the single leg deadlift']);
    expect(store.getState().data.settings.hasAnchor).toBe(true);
  });

  it('says the dip leaves the workout when the dip setup is turned off', async () => {
    const data = { ...defaultState(), settings: { ...defaultState().settings, hasDip: true } };
    const { user, toasts } = renderSettings({ data });
    await user.click(screen.getByRole('switch', { name: 'I have a safe dip setup' }));
    expect(toasts).toStrictEqual(['Dip left out of your workout']);
  });

  it('gives each rest stepper its own name, so the strength one changes only the strength rest', async () => {
    const { user, store } = renderSettings();
    await user.click(screen.getByRole('button', { name: 'Increase rest for strength' }));
    expect(screen.getByText('105 s')).toBeInTheDocument();
    expect(store.getState().data.settings.restCore).toBe(60);
  });

  it('lowers the core rest from its own stepper', async () => {
    const { user } = renderSettings();
    await user.click(screen.getByRole('button', { name: 'Decrease rest for core' }));
    expect(screen.getByText('45 s')).toBeInTheDocument();
  });

  it('keeps the keyboard on a rest stepper after a press', async () => {
    const { user } = renderSettings();
    const more = screen.getByRole('button', { name: 'Increase rest for strength' });
    await user.click(more);
    expect(more).toHaveFocus();
  });

  it('marks the core path picked as pressed', async () => {
    const { user } = renderSettings();
    await user.click(screen.getByRole('button', { name: 'Hanging leg raises' }));
    expect(screen.getByRole('button', { name: 'Hanging leg raises' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('shows the backup of the current history in the box', () => {
    renderSettings({ data: { ...defaultState(), sessions: [] } });
    expect(screen.getByRole('textbox', { name: 'Backup data' })).toHaveValue(
      backupText(defaultState())
    );
  });

  it('copies the backup to the clipboard', async () => {
    const { user, toasts } = renderSettings();
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await navigator.clipboard.readText()).toBe(backupText(defaultState()));
    expect(toasts).toStrictEqual(['Backup copied']);
  });

  it('imports a pasted backup and counts its workouts', async () => {
    const { user, toasts, store } = renderSettings();
    const box = screen.getByRole('textbox', { name: 'Backup data' });
    await user.clear(box);
    await user.click(box);
    await user.paste(ONE_WORKOUT);
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(toasts).toStrictEqual(['1 workout imported']);
    expect(store.getState().data.sessions).toHaveLength(1);
  });

  it('rejects a pasted text that is not a backup', async () => {
    const { user, toasts } = renderSettings();
    const box = screen.getByRole('textbox', { name: 'Backup data' });
    await user.clear(box);
    await user.type(box, 'junk');
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(toasts).toStrictEqual(['Invalid backup. Paste the full text.']);
  });

  it('plays the test sound and says what state the sound is in', async () => {
    const { user, toasts } = renderSettings({ sound: 'running' });
    await user.click(screen.getByRole('button', { name: 'Test sound' }));
    expect(toasts).toStrictEqual(['Sound is running. You should hear a chime.']);
  });

  it('says when the browser has no sound', async () => {
    const { user, toasts } = renderSettings({ sound: null });
    await user.click(screen.getByRole('button', { name: 'Test sound' }));
    expect(toasts).toStrictEqual(['This browser has no sound support.']);
  });

  it('asks before deleting everything', async () => {
    const { user, asked } = renderSettings();
    await user.click(screen.getByRole('button', { name: 'Delete everything' }));
    expect(asked.startOver).toBe(1);
  });
});
