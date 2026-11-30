import { SLOT_ORDER } from '../programs/index.ts';
import { useText } from '../shared/index.ts';
import type { WorkoutShell } from './WorkoutParts.tsx';
import type { Summary } from './types.ts';

// WHY: the last screen of a workout: how long it took, the level ups and the sets of each exercise.
export const SummaryBody = ({
  summary,
  shell,
}: {
  readonly summary: Summary | null;
  readonly shell: WorkoutShell;
}) => {
  const text = useText();
  const words = text.workout;
  const entries = summary?.entries ?? {};
  const shown = SLOT_ORDER.flatMap((slot) => {
    const entry = entries[slot];
    return entry ? [{ slot, entry }] : [];
  });
  return (
    <div className="w-body scrolls">
      <div className="w-title">
        <h1 className="w-name">{words.complete}</h1>
      </div>
      <p className="w-sub">
        {words.length(
          Math.max(1, Math.round((summary?.durationSec ?? 0) / 60)),
          Object.keys(entries).length
        )}
      </p>
      {(summary?.promotions ?? []).map((p) => (
        <div key={p.slot} className="up-banner">
          {words.levelUp(p.from, p.to)}
        </div>
      ))}
      <div style={{ marginTop: 14, borderTop: '2px solid var(--ink)' }}>
        {shown.length ? (
          shown.map(({ slot, entry }) => (
            <div key={slot} className="res">
              <span>{entry.name}</span>
              <span className="r">{text.exercise.sets(entry)}</span>
            </div>
          ))
        ) : (
          <p className="empty">{words.noSets}</p>
        )}
      </div>
      <div style={{ marginTop: 'auto', paddingTop: 22 }}>
        <button className="btn tape" onClick={shell.close}>
          {words.close}
        </button>
      </div>
    </div>
  );
};
