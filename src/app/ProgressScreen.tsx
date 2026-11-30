import { Progress } from '../history/index.ts';
import type { ProgressShell } from '../history/index.ts';
import { isoDate } from '../shared/index.ts';
import { useAppState } from './AppStore.tsx';

// WHY: the Progress screen belongs to history/, which cannot read the app store, so this hands it
// the history and the open section from the store.
export const ProgressScreen = ({ shell }: { readonly shell: ProgressShell }) => {
  const { data, progTab } = useAppState();
  return <Progress data={data} today={isoDate()} section={progTab} shell={shell} />;
};
