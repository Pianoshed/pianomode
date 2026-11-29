/** Bars, count-in and metronome clicks for a movement version. Pure: no audio, no React.
 *
 *  The server says how long each bar is (`bar_beats`) and may list the clicks itself (`click`).
 *  Nothing here assumes four beats: with neither field it falls back to the time signature's
 *  numerator. Beats are the movement's own units, the same as `steps[].beat`. */

import type { ClickMark, Version } from "./api";
import { beatSeconds } from "./playback";
import type { Click } from "@/lib/practice/clock";

const EPS = 1e-6;
type Meter = Pick<Version, "bar_beats" | "click" | "time_signature" | "total_beats">;

/** Length in beats of each bar, enough bars to cover the piece. */
export function barLengths(v: Pick<Meter, "bar_beats" | "time_signature" | "total_beats">): number[] {
  const fallback = Math.max(1, v.time_signature?.[0] ?? 4);
  const ok = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;
  const given = Array.isArray(v.bar_beats) ? v.bar_beats.filter(ok) : [];
  const each = ok(v.bar_beats) ? v.bar_beats : (given.at(-1) ?? fallback);
  const out = given.length ? [...given] : [];
  let sum = out.reduce((a, b) => a + b, 0);
  while (sum < v.total_beats - EPS && out.length < 10_000) {
    out.push(each);
    sum += each;
  }
  return out.length ? out : [each];
}

/** Beats in the first bar: the length of a count-in. */
export const countInLength = (v: Pick<Meter, "bar_beats" | "time_signature" | "total_beats">): number => Math.round(barLengths(v)[0] ?? 4);

export type Tick = { beat: number; accent: boolean };

/** Every tick of the piece, in order. Uses the server's `click` when it has one. */
export function ticksOf(v: Meter): Tick[] {
  const bars = barLengths(v);
  const starts: number[] = [];
  let at = 0;
  for (const len of bars) {
    starts.push(at);
    at += len;
  }
  const isBarStart = (b: number) => starts.some((s) => Math.abs(s - b) < EPS);
  if (v.click?.length) {
    const out: Tick[] = [];
    for (const m of v.click as ClickMark[]) {
      const beat = typeof m === "number" ? m : (m.beat ?? m.start_beat);
      if (typeof beat !== "number" || !Number.isFinite(beat) || beat >= v.total_beats - EPS) continue;
      out.push({ beat, accent: typeof m === "object" && m.accent !== undefined ? m.accent : isBarStart(beat) });
    }
    return out.sort((a, b) => a.beat - b.beat);
  }
  const out: Tick[] = [];
  bars.forEach((len, i) => {
    for (let k = 0; k < len - EPS; k++) {
      const beat = (starts[i] as number) + k;
      if (beat < v.total_beats - EPS) out.push({ beat, accent: k === 0 });
    }
  });
  return out;
}

/** Clicks for one run that starts at `fromBeat`. With `countIn`, a bar of count-in clicks comes
 *  first (only from the top of the piece). Times are seconds from the start of the run. */
export function clicksFor(v: Meter, fromBeat: number, tempo: number, countIn: boolean): Click[] {
  const spb = beatSeconds(tempo);
  const lead = countIn && fromBeat <= EPS ? countInLength(v) : 0;
  const out: Click[] = [];
  for (let i = 0; i < lead; i++) out.push({ time: i * spb, beat: i - lead, accent: i === 0, countIn: true, pass: 0 });
  for (const t of ticksOf(v)) {
    if (t.beat < fromBeat - EPS) continue;
    out.push({ time: (lead + t.beat - fromBeat) * spb, beat: t.beat, accent: t.accent, countIn: false, pass: 0 });
  }
  return out;
}
