import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppStoreProvider } from './AppStore.tsx';
import { Settings } from './Settings.tsx';
import type { SettingsShell } from './Settings.tsx';
import type { AppStore } from './store.ts';

// WHY: the screens move to React one at a time, so app.js hands the area of a converted screen to
// a React root and takes it back, unmounted, when another tab opens.
export const mountSettings = (
  element: Element,
  store: AppStore,
  shell: SettingsShell
): (() => void) => {
  const root = createRoot(element);
  root.render(
    <StrictMode>
      <AppStoreProvider store={store}>
        <Settings shell={shell} />
      </AppStoreProvider>
    </StrictMode>
  );
  return () => {
    root.unmount();
  };
};
