import { useState } from "react";
import type { TrendBucket } from "@/features/patient/lib/vitals";
import { cn } from "@/lib/utils";

/** The value axis: whole steps of `step` around the readings and the band, with a little room. */
function axisRange(values: number[], step: number) {
  const low = Math.floor((Math.min(...values) - step / 2) / step) * step;
  const high = Math.ceil((Math.max(...values) + step / 2) / step) * step;
  return { low: Math.max(0, low), high };
}

/**
 * One measure over time as a line (2px, markers at each reading, a value label above each), over
 * a shaded typical-range band, with a hover/focus tooltip per reading and a table for screen
 * readers. Used where the change matters more than the size, e.g. a child's head circumference;
 * `TrendChart` draws bars.
 */
export function GrowthLineChart({
  buckets,
  band,
  unit,
  caption,
}: {
  buckets: TrendBucket[];
  band: { low: number; high: number } | null;
  unit: string;
  caption: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const values = buckets.map((bucket) => bucket.values[0] ?? 0);
  const step = 5;
  const range = axisRange([...values, ...(band ? [band.low, band.high] : [])], step);
  const ticks = Array.from(
    { length: Math.round((range.high - range.low) / step) + 1 },
    (_, index) => range.low + index * step,
  );
  const y = (value: number) => ((value - range.low) / (range.high - range.low)) * 100;
  const x = (index: number) => ((index + 0.5) / buckets.length) * 100;
  const line = values.map((value, index) => `${x(index)},${100 - y(value)}`).join(" ");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2" aria-hidden>
        <div className="relative h-56 w-7 shrink-0">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2 type-caption text-fg-caption tabular-nums"
              style={{ bottom: `${y(tick)}%` }}
            >
              {tick}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-56">
            {band && (
              <div
                className="absolute inset-x-0 bg-success-100"
                style={{ bottom: `${y(band.low)}%`, height: `${y(band.high) - y(band.low)}%` }}
              />
            )}
            {ticks.map((tick, index) => (
              <div
                key={tick}
                className={cn(
                  "absolute inset-x-0 border-t",
                  index === 0 ? "border-divider" : "border-line",
                )}
                style={{ bottom: `${y(tick)}%` }}
              />
            ))}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 size-full overflow-visible text-primary"
            >
              <polyline
                points={line}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {buckets.map((bucket, index) => (
              <div
                key={bucket.key}
                className="absolute inset-y-0 -translate-x-1/2"
                style={{ left: `${x(index)}%`, width: `${100 / buckets.length}%` }}
                // The whole column is the hover target, not just the marker.
                onMouseEnter={() => setActive(index)}
                onMouseLeave={() => setActive(null)}
              >
                <span
                  className="absolute left-1/2 -translate-x-1/2 translate-y-1/2"
                  style={{ bottom: `${y(values[index]!)}%` }}
                >
                  <span
                    className={cn(
                      "block size-2.5 rounded-full border-2 border-primary bg-card ring-2 ring-card",
                      active === index && "size-3",
                    )}
                  />
                  <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 type-caption text-fg-heading tabular-nums">
                    {values[index]}
                  </span>
                </span>
                {active === index && (
                  <>
                    <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-divider" />
                    <div
                      className="pointer-events-none absolute left-1/2 z-10 mb-6 -translate-x-1/2 rounded-md border bg-card px-2.5 py-1.5 whitespace-nowrap shadow-sm"
                      style={{ bottom: `${y(values[index]!)}%` }}
                    >
                      <p className="type-caption text-fg-caption">{bucket.longLabel}</p>
                      <p className="type-body-sm-medium text-fg-heading">
                        {values[index]} {unit}
                      </p>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 flex">
            {buckets.map((bucket) => (
              <span
                key={bucket.key}
                className="flex-1 truncate text-center type-caption text-fg-caption"
              >
                {bucket.label}
              </span>
            ))}
          </div>
        </div>
      </div>
      {/* The chart's numbers, for screen readers. */}
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Age</th>
            <th scope="col">Reading ({unit})</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((bucket, index) => (
            <tr key={bucket.key}>
              <th scope="row">{bucket.longLabel}</th>
              <td>{values[index]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
