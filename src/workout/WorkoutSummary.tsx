import { SLOT_ORDER } from '../programs/index.ts';
import { useText } from '../shared/ui.ts';
import { Primary } from './WorkoutParts.tsx';
import { setOutcomes, summaryMinutes } from './screen.ts';
import type { Summary } from './types.ts';

const MARKS = { hit: '✓', missed: '✕', skipped: '·' } as const;

// WHY: the last screen of a workout: how long it took, the level ups and the sets of each exercise.
export const SummaryBody = ({
  summary,
  onDone,
}: {
  readonly summary: Summary | null;
  readonly onDone: () => void;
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
        {words.length(summaryMinutes(summary?.durationSec ?? 0), Object.keys(entries).length)}
      </p>
      {(summary?.promotions ?? []).map((p) => (
        <div key={p.slot} className="up-banner">
          {words.levelUp(p.from, p.to)}
        </div>
      ))}
      <div style={{ marginTop: 14, borderTop: '2px solid var(--ink)' }}>
        {shown.length ? (
          shown.map(({ slot, entry }) => {
            const outcomes = setOutcomes(entry);
            const missed = outcomes.filter((o) => o === 'missed').length;
            return (
              <div key={slot} className="res">
                <div>
                  <div>{entry.name}</div>
                  <div className={missed ? 'res-sub missed' : 'res-sub'}>
                    {words.summaryLine(entry.kind, entry.targets, missed)}
                  </div>
                </div>
                <span
                  className="marks"
                  role="img"
                  aria-label={words.setsLabel(entry.name, outcomes)}
                >
                  {outcomes.map((o, i) => (
                    <span key={i} className={'mark ' + o} aria-hidden="true">
                      {MARKS[o]}
                    </span>
                  ))}
                </span>
              </div>
            );
          })
        ) : (
          <p className="empty">{words.noSets}</p>
        )}
      </div>
      <div className="w-bar">
        <span className="w-round-gap"></span>
        <Primary check onClick={onDone}>
          {words.done}
        </Primary>
        <span className="w-round-gap"></span>
      </div>
    </div>
  );
};
