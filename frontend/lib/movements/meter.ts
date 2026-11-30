/** Time-signature helpers shared by the movement player and the lesson examples. Pure: no React,
 *  no audio. The bar grid, the click pattern and the count-in live in `count.ts`; this adds what
 *  the screen says about them: where we are in the bar, how the meter is counted, and how the
 *  tempo reads in the meter's own beat. */

import type { Step, Version } from "./api";
import { barLengths, pulsesOf } from "./count";
import { meterGroups } from "@/lib/practice/clock";

const EPS = 1e-6;

export type TimeSig = readonly [number, number];
/** The meters offered in the pickers, most common first. */
export const COMMON_METERS: readonly TimeSig[] = [
  [4, 4], [3, 4], [2, 4], [6, 8], [9, 8], [12, 8], [5, 4], [7, 8],
];

export const meterLabel = (ts: readonly number[]): string => `${ts[0] ?? 4}/${ts[1] ?? 4}`;
export const parseMeter = (text: string): [number, number] | null => {
  const m = /^(\d{1,2})\/(2|4|8|16)$/.exec(text);
  return m ? [Number(m[1]), Number(m[2])] : null;
};
export const sameMeter = (a: readonly number[], b: readonly number[]): boolean => a[0] === b[0] && a[1] === b[1];

/** The meters to list in a picker: the common ones, plus the movement's own if it is unusual. */
export function meterChoices(own: readonly number[]): TimeSig[] {
  const own2: TimeSig = [own[0] ?? 4, own[1] ?? 4];
  return COMMON_METERS.some((m) => sameMeter(m, own2)) ? [...COMMON_METERS] : [own2, ...COMMON_METERS];
}

export type Feel = {
  counting: string[]; // what to say on each pulse of a bar
  felt_beat: number; // quarter notes in one felt beat
  felt_name: string;
  compound: boolean;
  groups: number[];
};
export type MeterLike = Pick<Version, "time_signature" | "total_beats"> &
  Partial<Pick<Version, "bar_beats" | "click" | "counting" | "felt_beat" | "felt_name" | "compound" | "groups">>;

const NAMES: Record<string, string> = { "0.25": "sixteenth", "0.5": "eighth", "1": "quarter", "1.5": "dotted quarter", "2": "half" };

/** How the meter is counted. The server's words when it sent them; otherwise worked out from the
 *  time signature the same way the server does (6/8 -> 3+3, 5/4 -> 3+2, 7/8 -> 2+2+3). */
export function feelOf(v: MeterLike): Feel {
  const [num = 4, den = 4] = v.time_signature;
  const groups = v.groups?.length ? v.groups : meterGroups(num, den);
  const compound = v.compound ?? (den > 4 && num % 3 === 0 && groups.every((g) => g === 3));
  const unit = 4 / den;
  const felt = v.felt_beat ?? (compound ? unit * 3 : unit);
  let counting = v.counting;
  if (!counting?.length) {
    counting = [];
    if (groups.every((g) => g === 1)) groups.forEach((_, i) => counting!.push(String(i + 1)));
    else groups.forEach((g, i) => counting!.push(...(compound ? [String(i + 1), "la", "li"] : Array.from({ length: g }, (_, k) => String(k + 1))).slice(0, g)));
  }
  return { counting, felt_beat: felt, felt_name: v.felt_name ?? NAMES[String(felt)] ?? "beat", compound, groups };
}

/** The tempo as the player counts it: 90 quarter notes a minute in 6/8 is 60 dotted quarters. */
export const feltTempo = (quarterBpm: number, feltBeat: number): number => Math.round((quarterBpm / feltBeat) * 10) / 10;

/** "= 60 dotted quarter beats a minute", or null where the felt beat is a plain quarter note. */
export function feltTempoText(quarterBpm: number, feel: Feel): string | null {
  if (Math.abs(feel.felt_beat - 1) < EPS) return null;
  return `${feltTempo(quarterBpm, feel.felt_beat)} ${feel.felt_name} beats a minute`;
}

export type BarPosition = {
  bar: number; // 1-based
  pulse: number; // 1-based index of the click in the bar
  pulses: number; // clicks in a bar
  bars: number; // bars in the piece
};

/** Which bar and which pulse of it `beat` falls on. Before the piece it is bar 1, pulse 1; at or
 *  after the end it stays on the last pulse. */
export function positionAt(v: MeterLike, beat: number): BarPosition {
  const lens = barLengths({ bar_beats: v.bar_beats, time_signature: v.time_signature, total_beats: v.total_beats });
  const pulses = pulsesOf({ click: v.click, time_signature: v.time_signature });
  const b = Math.max(0, beat);
  let start = 0;
  let bar = 0;
  for (let i = 0; i < lens.length; i++) {
    bar = i;
    const len = lens[i] as number;
    if (b < start + len - EPS || i === lens.length - 1) break;
    start += len;
  }
  const into = b - start;
  const pulse = Math.max(1, pulses.filter((p) => p.at <= into + EPS).length);
  return { bar: bar + 1, pulse: Math.min(pulse, pulses.length), pulses: pulses.length, bars: lens.length };
}

/** How long a chord lasts, in the words a musician uses. */
export function barsText(bars: number): string {
  const whole = Math.floor(bars + EPS);
  const frac = bars - whole;
  const half = Math.abs(frac - 0.5) < 0.01;
  if (bars < 1 - EPS) return Math.abs(bars - 0.5) < 0.01 ? "half a bar" : Math.abs(bars - 0.25) < 0.01 ? "a quarter bar" : `${Math.round(bars * 100) / 100} bar`;
  if (Math.abs(frac) < 0.01) return whole === 1 ? "1 bar" : `${whole} bars`;
  return half ? `${whole}½ bars` : `${Math.round(bars * 100) / 100} bars`;
}

/** Where a chord starts and how long it lasts: "Bar 2 · count 1 · 1 bar". Falls back to beats for
 *  a movement frozen before the server sent bar positions. */
export function stepWhen(step: Pick<Step, "bar" | "count" | "bars" | "duration">): string {
  if (step.bar === undefined) return `${step.duration} beat${step.duration === 1 ? "" : "s"}`;
  return `Bar ${step.bar} · count ${step.count ?? 1} · ${barsText(step.bars ?? 1)}`;
}
