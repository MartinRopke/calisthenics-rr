import { Today } from '../history/index.ts';
import type { TodayShell } from '../history/index.ts';
import { isoDate } from '../shared/index.ts';
import { useAppState } from './AppStore.tsx';

// WHY: the Today screen belongs to history/, which cannot read the app store, so this hands it the
// history, the picked day and whether a workout waits to be resumed. An open workout is not one.
export const TodayScreen = ({ shell }: { readonly shell: TodayShell }) => {
  const { data, dayIdx, hasDraft, workout } = useAppState();
  return (
    <Today
      data={data}
      today={isoDate()}
      dayIdx={dayIdx}
      hasDraft={hasDraft && !workout}
      shell={shell}
    />
  );
};
