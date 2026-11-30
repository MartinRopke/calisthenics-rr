import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { ProgressShell, TodayShell } from '../history/index.ts';
import { AppStoreProvider, useAppState } from './AppStore.tsx';
import { ProgressScreen } from './ProgressScreen.tsx';
import { Settings } from './Settings.tsx';
import type { SettingsShell } from './Settings.tsx';
import { TabBar } from './TabBar.tsx';
import { TodayScreen } from './TodayScreen.tsx';
import type { AppStore, Tab } from './store.ts';

// WHY: what each screen asks of app.js, and the tab bar's way to open a tab.
export interface Shells {
  readonly pickTab: (tab: Tab) => void;
  readonly today: TodayShell;
  readonly progress: ProgressShell;
  readonly settings: SettingsShell;
}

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
// own defaults, as when app.js drew it.
export const Screens = ({ shells }: { readonly shells: Shells }) => {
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

// WHY: the tabs are React (ADR 0021), so one root owns the page under the workout and the sheets,
// which app.js still draws.
export const mountScreens = (element: Element, store: AppStore, shells: Shells): void => {
  createRoot(element).render(
    <StrictMode>
      <AppStoreProvider store={store}>
        <Screens shells={shells} />
      </AppStoreProvider>
    </StrictMode>
  );
};
