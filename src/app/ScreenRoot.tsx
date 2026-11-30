import { StrictMode } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { ProgressShell } from '../history/index.ts';
import { AppStoreProvider } from './AppStore.tsx';
import { ProgressScreen } from './ProgressScreen.tsx';
import { Settings } from './Settings.tsx';
import type { SettingsShell } from './Settings.tsx';
import type { AppStore } from './store.ts';

// WHY: the screens move to React one at a time, so app.js hands the area of a converted screen to
// a React root and takes it back, unmounted, when another tab opens.
const mountScreen = (element: Element, store: AppStore, screen: ReactNode): (() => void) => {
  const root = createRoot(element);
  root.render(
    <StrictMode>
      <AppStoreProvider store={store}>{screen}</AppStoreProvider>
    </StrictMode>
  );
  return () => {
    root.unmount();
  };
};

export const mountSettings = (element: Element, store: AppStore, shell: SettingsShell) =>
  mountScreen(element, store, <Settings shell={shell} />);

export const mountProgress = (element: Element, store: AppStore, shell: ProgressShell) =>
  mountScreen(element, store, <ProgressScreen shell={shell} />);
