import { ladderOf } from './levels.ts';
import type { LevelsState } from './levels.ts';
import type { Slot } from './catalog.ts';

// WHY: one bar per level of the ladder, filled up to the current level. The level text beside it
// says the same in words, so the bars stay hidden from screen readers.
export const LevelBars = ({
  state,
  slot,
}: {
  readonly state: LevelsState;
  readonly slot: Slot;
}) => {
  const current = state.levels[slot].idx;
  return (
    <div className="level-bars" aria-hidden="true">
      {ladderOf(state, slot).map((level, i) => (
        <span
          key={level.id}
          className={'level-bar ' + (i < current ? 'done' : i === current ? 'cur' : '')}
        ></span>
      ))}
    </div>
  );
};
