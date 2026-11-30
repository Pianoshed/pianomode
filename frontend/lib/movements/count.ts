/** Bars, count-in and metronome clicks for a movement version. Pure: no audio, no React.
 *
 *  Beats are the movement's own unit, quarter notes, the same as `steps[].beat`. So a bar is
 *  numerator * 4 / denominator beats long: 4/4 is 4, 3/4 is 3, 6/8 is 3, 7/8 is 3.5.
 *
 *  The server says how long each bar is (`bar_beats`) and gives the click pattern of ONE bar
 *  (`click`: `{ at, accent }`, `at` in beats from the bar line). That pattern is repeated for
 *  every bar. With neither field this falls back to the time signature, which gives the same
 *  pattern the server would: 6/8 clicks six eighths with 1 and 4 accented, 7/8 clicks 2+2+3. */

import type { ClickMark, Version } from "./api";
import { beatSeconds } from "./playback";
import { type Click, type Pulse, barBeatsOf, pulsePattern } from "@/lib/practice/clock";

const EPS = 1e-6;
type Meter = Pick<Version, "bar_beats" | "click" | "time_signature" | "total_beats">;
type BarInfo = Pick<Meter, "bar_beats" | "time_signature" | "total_beats">;

const timeSignature = (v: Pick<Meter, "time_signature">): [number, number] => {
  const [num, den] = v.time_signature ?? [];
  return [num && num > 0 ? num : 4, den && den > 0 ? den : 4];
};

/** Length in beats of each bar, enough bars to cover the piece. */
export function barLengths(v: BarInfo): number[] {
  const fallback = barBeatsOf(...timeSignature(v));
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

/** The clicks inside one bar. The server's `click` when it has one, else derived from the time
 *  signature. */
export function pulsesOf(v: Pick<Meter, "click" | "time_signature">): Pulse[] {
  const given: Pulse[] = [];
  for (const m of (v.click ?? []) as ClickMark[]) {
    const at = typeof m === "number" ? m : m.at;
    if (typeof at !== "number" || !Number.isFinite(at) || at < 0) continue;
    given.push({ at, accent: typeof m === "object" && m.accent !== undefined ? m.accent : at < EPS });
  }
  return given.length ? given.sort((a, b) => a.at - b.at) : pulsePattern(...timeSignature(v));
}

/** Beats in the first bar: the length of a count-in. Not rounded: 7/8 counts in 3.5 beats. */
export const countInLength = (v: BarInfo): number => barLengths(v)[0] ?? 4;

/** Which count-in click is sounding (1-based) `beatsIn` beats after the count-in began. */
export function countInPulseAt(v: Pick<Meter, "bar_beats" | "click" | "time_signature" | "total_beats">, beatsIn: number): number {
  const len = countInLength(v);
  const pulses = pulsesOf(v).filter((p) => p.at < len - EPS);
  return Math.max(1, Math.min(pulses.length, pulses.filter((p) => p.at <= beatsIn + EPS).length));
}

export type Tick = { beat: number; accent: boolean };

/** Every tick of the piece, in order: the bar's pattern at the start of each bar. */
export function ticksOf(v: Meter): Tick[] {
  const pulses = pulsesOf(v);
  const out: Tick[] = [];
  let start = 0;
  for (const len of barLengths(v)) {
    for (const p of pulses) {
      const beat = start + p.at;
      if (p.at < len - EPS && beat < v.total_beats - EPS) out.push({ beat, accent: p.accent });
    }
    start += len;
  }
  return out;
}

/** Clicks for one run that starts at `fromBeat`. With `countIn`, a bar of count-in clicks comes
 *  first (only from the top of the piece). Times are seconds from the start of the run. */
export function clicksFor(v: Meter, fromBeat: number, tempo: number, countIn: boolean): Click[] {
  const spb = beatSeconds(tempo);
  const lead = countIn && fromBeat <= EPS ? countInLength(v) : 0;
  const out: Click[] = [];
  if (lead > 0) {
    for (const p of pulsesOf(v)) {
      if (p.at < lead - EPS) out.push({ time: p.at * spb, beat: p.at - lead, accent: p.accent, countIn: true, pass: 0 });
    }
  }
  for (const t of ticksOf(v)) {
    if (t.beat < fromBeat - EPS) continue;
    out.push({ time: (lead + t.beat - fromBeat) * spb, beat: t.beat, accent: t.accent, countIn: false, pass: 0 });
  }
  return out;
}
