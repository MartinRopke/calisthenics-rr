import { createContext, useContext, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { AppState, AppStore } from './store.ts';

const StoreContext = createContext<AppStore | null>(null);

export const AppStoreProvider = ({
  store,
  children,
}: {
  readonly store: AppStore;
  readonly children: ReactNode;
}) => <StoreContext value={store}>{children}</StoreContext>;

// WHY: the old shell and the React screens share one store during the migration (ADR 0019), so
// React reads it as an external store instead of keeping state of its own.
export const useAppState = (): AppState => {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useAppState needs an AppStoreProvider above it');
  return useSyncExternalStore(store.subscribe, store.getState);
};
