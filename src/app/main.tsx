import { createSounds } from '../shared/index.ts';
import { createHistoryStore, defaultState } from '../history/index.ts';
import { mountApp } from './ScreenRoot.tsx';
import { createShell } from './shell.ts';
import { createAppStore, initialState } from './store.ts';
import { createWakeLock } from './wake-lock.ts';

// WHY: the entry point. It builds the store and the shell from the browser's storage, speaker and
// wake lock, mounts the app and loads the history.
const element = (id: string): Element => {
  const found = document.getElementById(id);
  if (!found) throw new Error('index.html has no #' + id);
  return found;
};

const history = createHistoryStore();
const store = createAppStore(initialState(defaultState()));
const vibrate = 'vibrate' in navigator ? (ms: number) => navigator.vibrate(ms) : undefined;
const shells = createShell({
  store,
  history,
  sounds: createSounds({ AudioContextClass: window.AudioContext, vibrate }),
  now: Date.now,
  scrollToTop: () => {
    window.scrollTo(0, 0);
  },
});
history.onStatus((sync) => {
  store.dispatch({ type: 'syncChanged', sync });
});
mountApp(
  element('app'),
  { overlay: element('overlay'), sheet: element('sheet'), toast: element('toast') },
  store,
  shells,
  createWakeLock(navigator.wakeLock)
);
shells.checkDraft();
void history.load(defaultState()).then((data) => {
  store.dispatch({ type: 'historyChanged', data });
});
