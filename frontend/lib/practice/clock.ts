/** The practice clock (Phase 7, step 2): pure functions, no audio, no React, no real clock.
 *
 *  A practice *plan* says how a piece is practised: at what tempo, with what count-in, over what
 *  loop, for how many passes, and whether the tempo steps up as passes go by. From a plan this
 *  module answers every timing question the practice screen and the metronome have:
 *  where each pass starts, which beat is sounding at a given second, when each click falls, and
 *  which parameters to send to the scoring API for a pass.
 *
 *  Conventions (they match the movement library):
 *  - Beats are the movement's own beat unit (quarter notes), counted from 0. A bar is
 *    `beatsPerBar` of them: numerator * 4 / denominator, so 3/4 is 3, 6/8 is 3 and 7/8 is 3.5.
 *  - Clicks follow the meter's pulses, not just whole beats: 6/8 clicks six eighth-notes a bar
 *    with the groups of three accented, 7/8 clicks 2+2+3, 5/4 clicks 3+2 (see `pulsePattern`).
 *  - Session seconds start at 0 when the plan starts, count-in included. These are the same
 *    seconds in which played notes are recorded, which is what scoring needs.
 *  - A loop that starts between clicks clicks from the next pulse.
 *  - The bar grid belongs to the piece, so a loop that starts mid-bar still accents bar lines
 *    where the piece has them.
 */

export const MIN_TEMPO = 20;
export const MAX_TEMPO = 400;
export const MIN_PERCENT = 10;
export const MAX_PERCENT = 200;
export const MAX_COUNT_IN = 16;
/** A plan with no fixed number of passes still plays at most this many before stopping. */
export const MAX_PASSES = 500;
const EPS = 1e-9;

/** One metronome click inside a bar: where it falls (in beats from the bar line) and whether it
 *  is accented. */
export type Pulse = { at: number; accent: boolean };

/** How a bar is felt, in pulses (quarters for x/4, eighths for x/8). Mirrors the server's
 *  `meter_groups`: 6/8 -> 3+3, 5/4 -> 3+2, 7/8 -> 2+2+3, 4/4 -> 1+1+1+1. */
export function meterGroups(num: number, den: number): number[] {
  const n = Math.max(1, Math.round(num));
  if (den <= 4) {
    if (n === 5) return [3, 2];
    if (n === 7) return [4, 3];
    return Array<number>(n).fill(1);
  }
  if (n % 3 === 0) return Array<number>(n / 3).fill(3);
  if (n === 5) return [3, 2];
  if (n === 1) return [1];
  const twos = Array<number>(Math.floor((n - (n % 2 ? 3 : 0)) / 2)).fill(2);
  return n % 2 ? [...twos, 3] : twos;
}

/** Bar length in quarter-note beats for a time signature such as [6, 8]. */
export function barBeatsOf(num: number, den: number): number {
  return num > 0 && den > 0 ? (num * 4) / den : 4;
}

/** One click per pulse of a bar: the bar line, and the start of each group of two or more
 *  pulses, accented (plain 4/4 and 3/4 accent only the bar line). Mirrors the server's
 *  `click_pattern`; used when a server response carries no `click` of its own. */
export function pulsePattern(num: number, den: number): Pulse[] {
  const unit = den > 0 ? 4 / den : 1;
  const out: Pulse[] = [];
  let pulse = 0;
  for (const g of meterGroups(num, den)) {
    for (let k = 0; k < g; k++, pulse++) out.push({ at: Math.round(pulse * unit * 1e4) / 1e4, accent: k === 0 && (g > 1 || pulse === 0) });
  }
  return out;
}

/** A click on every whole beat of a bar, the first accented: the pattern of any x/4 bar made of
 *  plain beats, and the fallback for a plan that names no pattern. */
export function wholeBeatPulses(barBeats: number): Pulse[] {
  const n = Math.max(1, Math.ceil(barBeats - EPS));
  return Array.from({ length: n }, (_, k) => ({ at: k, accent: k === 0 }));
}

export type LoopRegion = { startBeat: number; endBeat: number };
/** Speed trainer: start at `startPercent` of the base tempo and add `stepPercent` after every
 *  `everyPasses` passes, never going above `targetPercent`. */
export type Ramp = { startPercent: number; stepPercent: number; everyPasses: number; targetPercent: number };

export type PracticePlan = {
  baseTempo: number; // the piece's own tempo, in beats per minute
  percent: number; // practice speed as a percentage of the base tempo (ignored when `ramp` is set)
  beatsPerBar: number; // one bar in beats; may be fractional (7/8 is 3.5)
  /** Clicks inside one bar. Without it every whole beat of a bar clicks, the first accented. */
  pulses?: Pulse[];
  /** Optional length of every bar when bars differ (from the server's `bar_beats`); bar lines are
   *  accented where these bars start. Without it every bar is `beatsPerBar` long. */
  barBeats?: number[];
  totalBeats: number;
  countInBeats: number; // 0 for none: its length in beats (whole bars), clicked before the first pass
  countInEachPass: boolean; // repeat the count-in before every pass of a loop
  loop: LoopRegion | null;
  passes: number | null; // null: keep going (up to MAX_PASSES). Ignored without a loop: one pass
  ramp: Ramp | null;
};

export const clampTempo = (bpm: number): number => Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, bpm));
const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Practice tempo for a base tempo and a speed percentage, kept inside the supported range. */
export function effectiveTempo(baseTempo: number, percent: number): number {
  return round1(clampTempo((baseTempo * Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, percent))) / 100));
}

export function defaultPlan(
  piece: { tempo: number; time_signature: number[]; total_beats: number },
  overrides: Partial<PracticePlan> = {},
): PracticePlan {
  const [num = 4, den = 4] = piece.time_signature;
  const beatsPerBar = barBeatsOf(num, den);
  return {
    baseTempo: piece.tempo,
    percent: 100,
    beatsPerBar,
    pulses: pulsePattern(num, den),
    totalBeats: piece.total_beats,
    countInBeats: beatsPerBar,
    countInEachPass: false,
    loop: null,
    passes: null,
    ramp: null,
    ...overrides,
  };
}

// ---------------------------------------------------------------- loops

/** Why a loop is not usable, or null. Needs at least one beat, inside the piece. */
export function loopProblem(region: LoopRegion, totalBeats: number): string | null {
  const { startBeat, endBeat } = region;
  if (!Number.isFinite(startBeat) || !Number.isFinite(endBeat)) return "The loop needs a start and an end.";
  if (startBeat < 0) return "The loop cannot start before the piece.";
  if (endBeat > totalBeats + EPS) return "The loop cannot end after the piece.";
  if (endBeat - startBeat < 1 - EPS) return "The loop must be at least one beat long.";
  return null;
}

/** Widen a loop outward to whole bars so it starts and ends on bar lines. */
export function snapLoopToBars(region: LoopRegion, beatsPerBar: number, totalBeats: number): LoopRegion {
  const bar = Math.max(1, beatsPerBar);
  const startBeat = Math.max(0, Math.floor(region.startBeat / bar + EPS) * bar);
  const endBeat = Math.min(totalBeats, Math.ceil(region.endBeat / bar - EPS) * bar);
  return { startBeat, endBeat };
}

/** A loop covering chords `from` to `to` (inclusive, either order). */
export function loopFromSteps(
  steps: readonly { beat: number; duration: number }[],
  from: number,
  to: number,
  totalBeats: number,
): LoopRegion | null {
  if (steps.length === 0) return null;
  const a = Math.min(Math.max(0, Math.min(from, to)), steps.length - 1);
  const b = Math.min(Math.max(0, Math.max(from, to)), steps.length - 1);
  const first = steps[a] as { beat: number; duration: number };
  const last = steps[b] as { beat: number; duration: number };
  return { startBeat: first.beat, endBeat: Math.min(totalBeats, last.beat + last.duration) };
}

// ---------------------------------------------------------------- plan checks

/** Every reason a plan cannot be played. Empty means it can. */
export function planProblems(plan: PracticePlan): string[] {
  const out: string[] = [];
  if (!(plan.baseTempo >= MIN_TEMPO && plan.baseTempo <= MAX_TEMPO)) out.push(`The tempo must be ${MIN_TEMPO} to ${MAX_TEMPO} BPM.`);
  if (!Number.isFinite(plan.beatsPerBar) || plan.beatsPerBar <= 0) out.push("A bar must be longer than 0 beats.");
  if (!(plan.totalBeats > 0)) out.push("The piece has no length.");
  const countInMax = Math.max(MAX_COUNT_IN, Number.isFinite(plan.beatsPerBar) ? plan.beatsPerBar : 0); // one bar always fits
  if (!Number.isFinite(plan.countInBeats) || plan.countInBeats < 0 || plan.countInBeats > countInMax) out.push(`The count-in must be 0 to ${MAX_COUNT_IN} beats.`);
  if (plan.loop) {
    const p = loopProblem(plan.loop, plan.totalBeats);
    if (p) out.push(p);
  }
  if (plan.passes !== null && (!Number.isInteger(plan.passes) || plan.passes < 1 || plan.passes > MAX_PASSES)) out.push(`Passes must be 1 to ${MAX_PASSES}, or left open.`);
  if (!plan.ramp && !(plan.percent >= MIN_PERCENT && plan.percent <= MAX_PERCENT)) out.push(`Speed must be ${MIN_PERCENT}% to ${MAX_PERCENT}%.`);
  const r = plan.ramp;
  if (r) {
    if (!plan.loop) out.push("The speed trainer needs a loop to repeat.");
    if (r.startPercent < MIN_PERCENT || r.targetPercent > MAX_PERCENT) out.push(`Speeds must stay between ${MIN_PERCENT}% and ${MAX_PERCENT}%.`);
    if (r.stepPercent <= 0) out.push("The speed step must be above 0.");
    if (r.targetPercent < r.startPercent) out.push("The target speed cannot be below the starting speed.");
    if (!Number.isInteger(r.everyPasses) || r.everyPasses < 1) out.push("Speed up after a whole number of passes, 1 or more.");
  }
  return out;
}

/** Speed percentage used for a pass (0-based). */
export function passPercent(plan: PracticePlan, pass: number): number {
  const r = plan.ramp;
  if (!r) return plan.percent;
  const steps = Math.floor(Math.max(0, pass) / Math.max(1, r.everyPasses));
  return Math.min(r.targetPercent, r.startPercent + steps * r.stepPercent);
}

export const passTempo = (plan: PracticePlan, pass: number): number => effectiveTempo(plan.baseTempo, passPercent(plan, pass));

export const passBounds = (plan: PracticePlan): LoopRegion => plan.loop ?? { startBeat: 0, endBeat: plan.totalBeats };
export const passCount = (plan: PracticePlan): number => (plan.loop ? (plan.passes ?? MAX_PASSES) : 1);

// ---------------------------------------------------------------- timeline

export type PassTiming = {
  index: number;
  tempo: number;
  percent: number;
  startBeat: number;
  endBeat: number;
  countInBeats: number;
  startSeconds: number; // where this pass (its count-in, if any) begins in session time
  musicStartSeconds: number; // where startBeat sounds
  endSeconds: number;
};

/** Lay the first `count` passes end to end. The single place pass timing is computed. */
function layout(plan: PracticePlan, count: number): PassTiming[] {
  const bounds = passBounds(plan);
  const length = bounds.endBeat - bounds.startBeat;
  const out: PassTiming[] = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const percent = passPercent(plan, i);
    const tempo = effectiveTempo(plan.baseTempo, percent);
    const spb = 60 / tempo;
    const countIn = i === 0 || plan.countInEachPass ? plan.countInBeats : 0;
    const musicStart = cursor + countIn * spb;
    const end = musicStart + length * spb;
    out.push({
      index: i, tempo, percent, startBeat: bounds.startBeat, endBeat: bounds.endBeat, countInBeats: countIn,
      startSeconds: cursor, musicStartSeconds: musicStart, endSeconds: end,
    });
    cursor = end;
  }
  return out;
}

/** Timing of one pass (0-based). */
export const passTiming = (plan: PracticePlan, pass: number): PassTiming => layout(plan, pass + 1)[pass] as PassTiming;

/** Timing of every pass. */
export const timeline = (plan: PracticePlan): PassTiming[] => layout(plan, passCount(plan));

export const planSeconds = (plan: PracticePlan): number => (timeline(plan).at(-1)?.endSeconds ?? 0);

export type Position = {
  pass: number;
  beat: number; // the piece beat sounding now (the loop start during a count-in)
  inCountIn: boolean;
  countInBeat: number | null; // 1-based count-in beat while counting in
  tempo: number;
  finished: boolean;
};

/** Where the practice is `seconds` after it started. After the last pass `finished` is true and
 *  the position stays at the end of that pass. */
export function positionAt(plan: PracticePlan, seconds: number): Position {
  const passes = timeline(plan);
  const t = Math.max(0, seconds);
  for (const p of passes) {
    if (t < p.endSeconds - EPS) {
      const spb = 60 / p.tempo;
      if (t < p.musicStartSeconds - EPS) {
        const ahead = (t - p.startSeconds) / spb + EPS; // beats into the count-in
        const clicks = countInPulses(plan, p.countInBeats);
        const n = Math.max(1, Math.min(clicks.length, clicks.filter((c) => c.at <= ahead).length));
        return { pass: p.index, beat: p.startBeat, inCountIn: true, countInBeat: n, tempo: p.tempo, finished: false };
      }
      return { pass: p.index, beat: p.startBeat + (t - p.musicStartSeconds) / spb, inCountIn: false, countInBeat: null, tempo: p.tempo, finished: false };
    }
  }
  const last = passes.at(-1) as PassTiming;
  return { pass: last.index, beat: last.endBeat, inCountIn: false, countInBeat: null, tempo: last.tempo, finished: true };
}

/** Session time at which `beat` sounds during `pass`, or null if the pass does not cover it. */
export function timeAtBeat(plan: PracticePlan, pass: number, beat: number): number | null {
  if (pass < 0 || pass >= passCount(plan)) return null;
  const p = passTiming(plan, pass);
  if (beat < p.startBeat - EPS || beat > p.endBeat + EPS) return null;
  return p.musicStartSeconds + (beat - p.startBeat) * (60 / p.tempo);
}

// ---------------------------------------------------------------- clicks

export type Click = {
  time: number; // session seconds
  beat: number; // piece beat; count-in clicks use the beats just before the loop start
  accent: boolean; // first pulse of a group (the bar line, and the groups inside 6/8, 5/4, 7/8 ...)
  countIn: boolean;
  pass: number;
};

const pulsesOf = (plan: PracticePlan): Pulse[] => (plan.pulses?.length ? plan.pulses : wholeBeatPulses(plan.beatsPerBar));

/** The clicks of a count-in `length` beats long: the bar's pattern, repeated for each bar. Offsets
 *  are in beats from the start of the count-in. */
export function countInPulses(plan: PracticePlan, length: number): Pulse[] {
  const bar = plan.beatsPerBar;
  const out: Pulse[] = [];
  if (!(bar > 0)) return out;
  for (let k = 0; k * bar < length - EPS && k < 10_000; k++) {
    for (const u of pulsesOf(plan)) {
      const at = k * bar + u.at;
      if (u.at < bar - EPS && at < length - EPS) out.push({ at, accent: u.accent });
    }
  }
  return out;
}

/** The bars that overlap [fromBeat, toBeat), each with its start and length in beats. Bars come
 *  from `barBeats` (the last length repeats) or are all `beatsPerBar` long. */
function* barsBetween(plan: PracticePlan, fromBeat: number, toBeat: number): Generator<{ start: number; len: number }> {
  const lens = (plan.barBeats ?? []).filter((n) => Number.isFinite(n) && n > 0);
  const fallback = lens.at(-1) ?? plan.beatsPerBar;
  if (!(fallback > 0)) return;
  let start = 0;
  for (let i = 0; start < toBeat - EPS && i < 100_000; i++) {
    const len = lens[i] ?? fallback;
    if (start + len > fromBeat + EPS) yield { start, len };
    start += len;
  }
}

/** Clicks for one pass: its count-in, then a click on every pulse of the music. */
export function clicksForPass(plan: PracticePlan, pass: number): Click[] {
  const p = passTiming(plan, pass);
  const spb = 60 / p.tempo;
  const out: Click[] = [];
  for (const u of countInPulses(plan, p.countInBeats)) {
    out.push({ time: p.startSeconds + u.at * spb, beat: p.startBeat - (p.countInBeats - u.at), accent: u.accent, countIn: true, pass });
  }
  const pulses = pulsesOf(plan);
  for (const bar of barsBetween(plan, p.startBeat, p.endBeat)) {
    for (const u of pulses) {
      if (u.at >= bar.len - EPS) continue;
      const b = bar.start + u.at;
      if (b < p.startBeat - EPS) continue;
      if (b >= p.endBeat - EPS) break;
      out.push({ time: p.musicStartSeconds + (b - p.startBeat) * spb, beat: b + 0, accent: u.accent, countIn: false, pass });
    }
  }
  return out;
}

/** Every click of the plan in time order, produced lazily so an open-ended loop costs nothing
 *  until it is played. */
export function* allClicks(plan: PracticePlan): Generator<Click> {
  const n = passCount(plan);
  for (let i = 0; i < n; i++) yield* clicksForPass(plan, i);
}

// ---------------------------------------------------------------- notes of a pass

export type TimedNote = { midi: number; hand: "L" | "R"; startSeconds: number; durationSeconds: number; chordIndex: number; beat: number };

/** The music's notes that sound in one pass, placed in session time. A note that starts before
 *  the loop and is still sounding at its start is not replayed; one that runs past the end is cut
 *  at the loop end. Muted hands are left out. */
export function notesForPass(
  plan: PracticePlan,
  pass: number,
  events: readonly { midi: number; hand: "L" | "R"; start_beat: number; duration_beats: number; chord_index: number }[],
  hands: { L: boolean; R: boolean } = { L: true, R: true },
): TimedNote[] {
  const p = passTiming(plan, pass);
  const spb = 60 / p.tempo;
  const out: TimedNote[] = [];
  for (const e of events) {
    if (!hands[e.hand]) continue;
    if (e.start_beat < p.startBeat - EPS || e.start_beat >= p.endBeat - EPS) continue;
    const length = Math.min(e.duration_beats, p.endBeat - e.start_beat);
    out.push({
      midi: e.midi, hand: e.hand, chordIndex: e.chord_index, beat: e.start_beat,
      startSeconds: p.musicStartSeconds + (e.start_beat - p.startBeat) * spb, durationSeconds: length * spb,
    });
  }
  return out.sort((a, b) => a.startSeconds - b.startSeconds || a.midi - b.midi);
}

// ---------------------------------------------------------------- scoring hand-off

export type ScoringParams = { tempo_bpm: number; offset_s: number; beat_range: [number, number] | null };

/** The values the scoring API needs for one pass, so a player's notes (recorded in session
 *  seconds) are scored against the right beats. `offset_s` is the session time of beat 0, even
 *  when the pass starts mid-piece. */
export function scoringParams(plan: PracticePlan, pass: number): ScoringParams {
  const p = passTiming(plan, pass);
  const spb = 60 / p.tempo;
  const whole = !plan.loop;
  return {
    tempo_bpm: p.tempo,
    offset_s: Math.max(0, p.musicStartSeconds - p.startBeat * spb),
    beat_range: whole ? null : [p.startBeat, p.endBeat],
  };
}
