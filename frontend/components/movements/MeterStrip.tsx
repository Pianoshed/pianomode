"use client";

import type { Feel } from "@/lib/movements/meter";
import { meterLabel } from "@/lib/movements/meter";

export type StripPulse = { at: number; accent: boolean };

/** The time signature made visible: its badge, one dot per click of the bar with the groups spaced
 *  apart (6/8 shows 3 + 3, 7/8 shows 2 + 2 + 3), the accented clicks larger, and the dot that is
 *  sounding lit. `active` is the 1-based click of the bar, or null when stopped. */
export function MeterStrip({
  timeSignature,
  feel,
  pulses,
  active,
  bar,
  bars,
  countingIn = false,
}: {
  timeSignature: readonly number[];
  feel: Feel;
  pulses: readonly StripPulse[];
  active: number | null;
  bar?: number | null;
  bars?: number;
  countingIn?: boolean;
}) {
  // Start a new group wherever the server's group sizes say a group begins.
  const starts = new Set<number>();
  let n = 0;
  for (const g of feel.groups) {
    starts.add(n);
    n += g;
  }
  const label = feel.counting[(active ?? 1) - 1];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2" role="group" aria-label={`Time signature ${meterLabel(timeSignature)}`}>
      <span className="rounded-md border border-line bg-surface-2 px-2 py-0.5 text-sm font-bold tabular-nums" title={`${meterLabel(timeSignature)} time`}>
        {meterLabel(timeSignature)}
      </span>
      <ol className="flex items-center" aria-label="Pulses in a bar">
        {pulses.map((p, i) => {
          const on = active === i + 1;
          return (
            <li key={`${p.at}-${i}`} className={`flex items-end ${starts.has(i) && i > 0 ? "ml-3" : "ml-1"}`}>
              <span
                aria-current={on ? "true" : undefined}
                className={`block rounded-full border transition-colors ${p.accent ? "h-4 w-4" : "h-2.5 w-2.5"} ${
                  on ? (countingIn ? "border-muted bg-muted" : "border-accent bg-accent") : p.accent ? "border-muted bg-surface" : "border-line bg-surface-2"
                }`}
              />
            </li>
          );
        })}
      </ol>
      <span className="min-w-[7ch] text-sm text-muted" aria-live="off">
        {active !== null ? (
          <>
            {bar ? (
              <>
                Bar <span className="font-semibold tabular-nums text-fg">{bar}</span>
                {bars ? <span className="tabular-nums">/{bars}</span> : null} ·{" "}
              </>
            ) : null}
            <span className="font-semibold text-fg">{label ?? active}</span>
          </>
        ) : (
          <span>{feel.counting.length ? feel.counting.join(" ") : ""}</span>
        )}
      </span>
    </div>
  );
}
