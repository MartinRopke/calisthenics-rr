import { useState } from 'react';
import type { KeyboardEvent } from 'react';

interface Bar {
  readonly value: number;
  readonly label: string;
  readonly caption: string;
  readonly up: boolean;
}
interface Props {
  readonly items: readonly Bar[];
  readonly label: string;
  readonly height: number;
}

const WIDTH = 320;
const PAD = 16;
const GAP = 8;

// WHY: the path of a bar with rounded top corners, flat at the base line.
const barPath = (x: number, y: number, w: number, base: number, r: number) =>
  `M${String(x)},${String(base)}V${String(y + r)}Q${String(x)},${String(y)} ${String(x + r)},${String(y)}H${String(x + w - r)}Q${String(x + w)},${String(y)} ${String(x + w)},${String(y + r)}V${String(base)}Z`;

// WHY: each bar is a workout. Tapping one, or pressing Enter or Space on it, shows its caption under
// the chart. Before that the caption is the one of the last bar.
export const BarChart = ({ items, label, height }: Props) => {
  const [picked, setPicked] = useState<number | null>(null);
  const n = items.length;
  const max = Math.max(1, ...items.map((bar) => bar.value));
  const barWidth = Math.min(34, (WIDTH - GAP * (n + 1)) / n);
  const firstX = (WIDTH - (n * barWidth + (n + 1) * GAP)) / 2 + GAP;
  const plotH = height - 2 * PAD;
  const base = height - PAD;
  const shown = items[picked ?? n - 1];
  const onKey = (i: number) => (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    setPicked(i);
  };
  return (
    <div className="chart-box">
      <svg
        className="chart"
        viewBox={`0 0 ${String(WIDTH)} ${String(height)}`}
        role="group"
        aria-label={label}
      >
        {items.map((bar, i) => {
          const x = firstX + i * (barWidth + GAP);
          const h = Math.max(bar.value ? 3 : 0, (plotH * bar.value) / max);
          const y = base - h;
          return (
            <g
              key={i}
              className={'bar' + (bar.up ? ' up' : '') + (picked === i ? ' sel' : '')}
              tabIndex={0}
              role="button"
              aria-pressed={picked === i}
              aria-label={bar.caption}
              onClick={() => {
                setPicked(i);
              }}
              onKeyDown={onKey(i)}
            >
              <rect
                x={x - GAP / 2}
                y="0"
                width={barWidth + GAP}
                height={height}
                fill="transparent"
              />
              {h ? <path d={barPath(x, y, barWidth, base, Math.min(4, h))} /> : null}
              {i === n - 1 ? (
                <text x={x + barWidth / 2} y={y - 4} textAnchor="middle">
                  {bar.value}
                </text>
              ) : null}
              <text x={x + barWidth / 2} y={height - 2} textAnchor="middle">
                {bar.label}
              </text>
            </g>
          );
        })}
        <line className="base" x1="0" x2={WIDTH} y1={base} y2={base} />
      </svg>
      <p className="chart-cap" aria-live="polite">
        {shown?.caption ?? ''}
      </p>
    </div>
  );
};
