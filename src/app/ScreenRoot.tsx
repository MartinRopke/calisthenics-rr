import { StrictMode, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { isOver, isTicking } from '../workout/index.ts';
import { WorkoutScreen } from '../workout/ui.ts';
import type { WorkoutShell } from '../workout/ui.ts';
import { AppStoreProvider, useAppState } from './AppStore.tsx';
import { PlayerCaptions } from '../exercises/ui.ts';
import {
  useBrowserEvents,
  usePageLock,
  usePressFeel,
  usePlayerCaptions,
  useWakeLock,
  useWorkoutTick,
} from './browser.ts';
import { ProgressScreen } from './ProgressScreen.tsx';
import { Settings } from './Settings.tsx';
import { Sheets } from './Sheets.tsx';
import type { Shells } from './shell.ts';
import { TabBar } from './TabBar.tsx';
import { TodayScreen } from './TodayScreen.tsx';
import type { AppStore, Tab } from './store.ts';
import type { WakeLock } from './wake-lock.ts';

const TOAST_MS = 2200;

const Screen = ({ tab, shells }: { readonly tab: Tab; readonly shells: Shells }) => {
  switch (tab) {
    case 'today':
      return <TodayScreen shell={shells.today} />;
    case 'progress':
      return <ProgressScreen shell={shells.progress} />;
    case 'settings':
      return <Settings shell={shells.settings} />;
  }
};

// WHY: the key draws a new screen on each tab, so it enters with its animation and starts from its
// own defaults.
const Screens = ({ shells }: { readonly shells: Shells }) => {
  const { tab } = useAppState();
  return (
    <>
      <div key={tab} className="view-enter">
        <Screen tab={tab} shells={shells} />
      </div>
      <TabBar tab={tab} pickTab={shells.pickTab} />
    </>
  );
};

// WHY: the workout belongs to workout/, which cannot read the app store, so this hands it the
// workout, its summary and the time of its last event.
const WorkoutOverlay = ({ shell }: { readonly shell: WorkoutShell }) => {
  const { workout, summary, lastEventAt } = useAppState();
  return workout ? (
    <WorkoutScreen workout={workout} summary={summary} now={lastEventAt} shell={shell} />
  ) : null;
};

// WHY: a toast hides itself after a while. The key starts a new one, with its animation, even
// when the text is the same.
const Toast = ({ hide }: { readonly hide: (id: number) => void }) => {
  const { toast } = useAppState();
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      hide(toast.id);
    }, TOAST_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [toast, hide]);
  return toast ? (
    <div key={toast.id} className="toast" role="status">
      {toast.text}
    </div>
  ) : null;
};

export interface Targets {
  readonly overlay: Element;
  readonly sheet: Element;
  readonly toast: Element;
}

// WHY: the page with the open tab, and over it, through portals, the workout, the sheets and the
// toast (ADR 0021). The browser hooks run the workout timer, keep the screen on, follow the
// document events and keep the captions of the video players off.
export const App = ({
  shells,
  wakeLock,
  targets,
}: {
  readonly shells: Shells;
  readonly wakeLock: WakeLock;
  readonly targets: Targets;
}) => {
  const { sheet, workout } = useAppState();
  useWorkoutTick(shells.tick, workout ? isTicking(workout) : false);
  useWakeLock(wakeLock, workout ? !isOver(workout) : false);
  usePageLock(Boolean(sheet) || Boolean(workout));
  usePressFeel();
  const events = useMemo(
    () => ({
      visible: shells.visible,
      storageChanged: shells.storageChanged,
      tapped: shells.tapped,
      closeSheet: shells.sheet.close,
    }),
    [shells]
  );
  useBrowserEvents(events, Boolean(sheet));
  return (
    <PlayerCaptions value={usePlayerCaptions}>
      <Screens shells={shells} />
      {createPortal(<WorkoutOverlay shell={shells.workout} />, targets.overlay)}
      {createPortal(<Sheets shell={shells.sheet} />, targets.sheet)}
      {createPortal(<Toast hide={shells.hideToast} />, targets.toast)}
    </PlayerCaptions>
  );
};

// WHY: one root owns the page and everything over it.
export const mountApp = (
  page: Element,
  targets: Targets,
  store: AppStore,
  shells: Shells,
  wakeLock: WakeLock
): void => {
  createRoot(page).render(
    <StrictMode>
      <AppStoreProvider store={store}>
        <App shells={shells} wakeLock={wakeLock} targets={targets} />
      </AppStoreProvider>
    </StrictMode>
  );
};
