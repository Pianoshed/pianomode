/** Pure helpers for lessons: wording, ordering, and how an example is shown and played. */

import type { ScheduledEvent } from "@/lib/piano/audio";
import { type Mark, type Overlay, nameToPc } from "@/lib/piano/highlight";
import { beatSeconds, type SoundStyle } from "@/lib/movements/playback";
import { clicksFor, countInLength } from "@/lib/movements/count";
import type { Click } from "@/lib/practice/clock";
import type { Example, ExampleItem, ExampleMeter, Goal, Level, LessonStatus, LessonSummary } from "./api";

export const LEVEL_LABEL: Record<Level, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced", expert: "Expert" };
export const LEVEL_ORDER: readonly Level[] = ["beginner", "intermediate", "advanced", "expert"];
export const STATUS_LABEL: Record<LessonStatus, string> = { not_started: "Not started", in_progress: "In progress", practised: "Practised" };

/** "3 of 5", never showing more than the goal. */
export const goalText = (g: Pick<Goal, "correct" | "goal">): string => `${Math.min(g.correct, g.goal)} of ${g.goal}`;

/** Where a practice goal is practised: the theory screen opened on that exercise and level. */
export const practiceHref = (g: Pick<Goal, "kind" | "difficulty">): string =>
  `/theory?kind=${encodeURIComponent(g.kind)}&level=${encodeURIComponent(g.difficulty)}`;

export type LevelGroup = { level: Level; lessons: LessonSummary[] };
/** Lessons grouped by level, keeping curriculum order inside each group and omitting empty levels. */
export function groupByLevel(items: readonly LessonSummary[]): LevelGroup[] {
  return LEVEL_ORDER.map((level) => ({ level, lessons: items.filter((i) => i.level === level) })).filter((g) => g.lessons.length > 0);
}

/** The lesson to suggest next: the first unfinished one whose prerequisites are practised; failing
 *  that, the first unfinished one. Null when everything is practised. Advice only. */
export function suggestNext(items: readonly LessonSummary[]): LessonSummary | null {
  const open = items.filter((i) => i.status !== "practised");
  return open.find((i) => i.unmet_prerequisites.length === 0) ?? open[0] ?? null;
}

export function summaryCounts(items: readonly LessonSummary[]): { practised: number; total: number } {
  return { practised: items.filter((i) => i.status === "practised").length, total: items.length };
}

// ------------------------------------------------------------------ examples on the keyboard

const rootPc = (label: string): number | null => {
  const m = /^[A-G][#b]*/.exec(label);
  return m ? nameToPc(m[0]) : null;
};

/** Which hand plays each note of an item, or null when the item should be drawn without hands: a
 *  plain chord or scale a beginner plays with one hand does not need hand badges on every key. Hands
 *  are shown when the engine voiced the item for two hands, or when both hands have notes. */
export function handsOf(item: Pick<ExampleItem, "left" | "right" | "two_hand">): Map<number, "L" | "R"> | null {
  const left = item.left ?? [];
  const right = item.right ?? [];
  if (!(item.two_hand || (left.length > 0 && right.length > 0))) return null;
  const out = new Map<number, "L" | "R">();
  for (const m of right) out.set(m, "R");
  for (const m of left) out.set(m, "L"); // a note in both lists is the left hand's (the bass)
  return out;
}

/** Marks for one item of an example. Chords mark their root; a scale marks the tonic. Keys are
 *  labelled with their spelled names (a lesson teaches the names; an exercise would not). */
export function overlayForItem(example: Pick<Example, "type" | "items">, index: number): Overlay | null {
  const item: ExampleItem | undefined = example.items[index];
  if (!item || item.midi.length === 0) return null;
  const root = example.type === "scale" ? nameToPc(example.items[0]?.notes[0] ?? "") : example.type === "interval" || example.type === "midi" ? null : rootPc(item.label);
  const marks = new Map<number, Mark>();
  const spelling: Record<number, string> = {};
  const hands = handsOf(item);
  const lowest = Math.min(...item.midi);
  item.midi.forEach((m, i) => {
    const name = item.notes[i] ?? "";
    const pc = ((m % 12) + 12) % 12;
    const hand = hands?.get(m);
    marks.set(m, {
      role: root !== null && pc === root ? "root" : "tone",
      label: name,
      ...(hand ? { hand, ...(m === lowest ? { bass: true } : {}) } : {}),
    });
    if (name && spelling[pc] === undefined) spelling[pc] = name;
  });
  return { source: "chord", title: item.label, marks, spelling };
}

/** The example's playback in the form the audio engine takes. */
export const eventsFor = (example: Pick<Example, "play">): ScheduledEvent[] =>
  example.play.map((p) => ({ notes: p.notes, start: p.start, duration: p.duration }));

/** Which item is sounding at `beat` (the last step that has started). */
export function itemAtBeat(example: Pick<Example, "play">, beat: number): number {
  let item = example.play[0]?.item ?? 0;
  for (const p of example.play) if (p.start <= beat + 1e-6) item = p.item;
  return item;
}

export const exampleBeats = (example: Pick<Example, "play">): number => example.play.reduce((m, p) => Math.max(m, p.start + p.duration), 0);

/** MIDI note to centre the keyboard on for an item. */
export function centreOfItem(item: Pick<ExampleItem, "midi">): number | null {
  return item.midi.length ? Math.round((Math.min(...item.midi) + Math.max(...item.midi)) / 2) : null;
}

// ------------------------------------------------------------------ examples in a time signature

/** The example's meter, or null for an example that is about notes and chords alone. */
export const meterOf = (example: Pick<Example, "meter">): ExampleMeter | null => example.meter ?? null;

/** The bar an item first sounds in, for examples that have a meter. */
export function barOfItem(example: Pick<Example, "play">, item: number): number | null {
  const step = example.play.find((p) => p.item === item);
  return step?.bar ?? null;
}

export type TimedNote = { midi: number; startSeconds: number; durationSeconds: number };
export type ExampleRun = {
  clicks: Click[]; // seconds from the start of the run, the count-in first
  notes: TimedNote[]; // seconds from the first beat of the music (after the count-in)
  leadSeconds: number; // how long the count-in lasts
  passSeconds: number; // one pass of the music
  totalBeats: number;
};

/** Everything a metered example needs to play: the metronome clicks (a count-in, then the bar's
 *  click pattern for every bar) and the notes, for `passes` passes in a row. Clicks and notes come
 *  out in the same seconds, so one audio-clock origin keeps them together. The notes are the
 *  meter's comping pattern, or in "block" style the held chords (also the fallback when the lesson
 *  gives no pattern). Null for an example without a meter. */
export function exampleRun(
  example: Pick<Example, "meter" | "comping" | "play">,
  tempo: number,
  opts: { countIn: boolean; style: SoundStyle; passes?: number },
): ExampleRun | null {
  const meter = meterOf(example);
  if (!meter) return null;
  const passes = Math.max(1, Math.floor(opts.passes ?? 1));
  const spb = beatSeconds(tempo);
  const shape = { time_signature: meter.time_signature, total_beats: meter.total_beats, bar_beats: meter.bar_beats, click: meter.click };
  const leadBeats = opts.countIn ? countInLength(shape) : 0;
  const clicks: Click[] = [...clicksFor(shape, 0, tempo, opts.countIn)];
  for (let k = 1; k < passes; k++) {
    for (const c of clicksFor(shape, 0, tempo, false)) {
      clicks.push({ ...c, time: c.time + (leadBeats + k * meter.total_beats) * spb, pass: k });
    }
  }
  const comp = opts.style === "feel" ? (example.comping ?? []) : [];
  const notes: TimedNote[] = [];
  for (let k = 0; k < passes; k++) {
    const offset = k * meter.total_beats;
    if (comp.length) {
      for (const e of comp) notes.push({ midi: e.midi, startSeconds: (offset + e.start_beat) * spb, durationSeconds: e.duration_beats * spb });
    } else {
      for (const p of example.play) for (const midi of p.notes) notes.push({ midi, startSeconds: (offset + p.start) * spb, durationSeconds: p.duration * spb });
    }
  }
  return { clicks, notes, leadSeconds: leadBeats * spb, passSeconds: meter.total_beats * spb, totalBeats: meter.total_beats };
}

// ------------------------------------------------------------------ the piano roll of an example

export type RollNote = { midi: number; start: number; length: number; hand: "L" | "R"; item: number };

/** The notes for an example's piano roll, each with its hand. The meter's comping pattern says the
 *  hand of every note itself. Without one, each play step says which of its notes each hand plays
 *  (`left` / `right`); only an old response with neither falls back to "below middle C is the left
 *  hand". */
export function rollNotes(example: Pick<Example, "comping" | "play">): RollNote[] {
  if (example.comping?.length) {
    return example.comping.map((n) => ({ midi: n.midi, start: n.start_beat, length: n.duration_beats, hand: n.hand, item: n.chord_index }));
  }
  return example.play.flatMap((p) => {
    const left = new Set(p.left ?? []);
    const right = new Set(p.right ?? []);
    const known = left.size > 0 || right.size > 0;
    return p.notes.map((midi) => ({
      midi,
      start: p.start,
      length: p.duration,
      hand: known ? (left.has(midi) ? "L" : "R") : midi < 60 ? "L" : "R",
      item: p.item,
    }));
  });
}

/** Whether an example is worth a piano roll under its keyboard: an uploaded clip, a groove or
 *  accompaniment (the roll is the only place its left-hand and right-hand rhythm can be seen), or a
 *  chord the engine voiced for two hands. A plain chord or scale needs only the keyboard. */
export const hasRoll = (example: Pick<Example, "type" | "comping" | "items">): boolean =>
  example.type === "midi" || (example.comping?.length ?? 0) > 0 || example.items.some((i) => i.two_hand === true);

/** The notes sounding at `beat`. Between hits (every note has ended, the next not yet struck) the
 *  notes of the most recent strike stay, so a keyboard following the music does not blink empty. */
export function soundingAt(notes: readonly RollNote[], beat: number): RollNote[] {
  const on = notes.filter((n) => n.start <= beat + 1e-6 && beat < n.start + n.length - 1e-6);
  if (on.length > 0) return on;
  const started = notes.filter((n) => n.start <= beat + 1e-6);
  if (started.length === 0) return [];
  const last = Math.max(...started.map((n) => n.start));
  return started.filter((n) => Math.abs(n.start - last) < 1e-6);
}

/** The keyboard marks for what is sounding at `beat` of a groove: each key carries the hand that is
 *  playing it right now, so a walking bass visibly walks. Spelling and the root come from the chord
 *  of `index`. Without a groove (no comping) this is the chord's own marks. */
export function overlayAtBeat(example: Pick<Example, "type" | "items" | "comping" | "play">, index: number, beat: number): Overlay | null {
  const base = overlayForItem(example, index);
  if (!base || !example.comping?.length) return base;
  const now = soundingAt(rollNotes(example), beat);
  if (now.length === 0) return base;
  const rootPc = [...base.marks.entries()].find(([, m]) => m.role === "root");
  const rpc = rootPc ? ((rootPc[0] % 12) + 12) % 12 : null;
  const item = example.items[index];
  const lowest = Math.min(...now.map((n) => n.midi));
  const marks = new Map<number, Mark>();
  for (const n of [...now].sort((a, b) => (a.hand === "R" ? 1 : 0) - (b.hand === "R" ? 1 : 0))) {
    const pc = ((n.midi % 12) + 12) % 12;
    const at = item?.midi.indexOf(n.midi) ?? -1;
    const label = (at >= 0 ? item?.notes[at] : undefined) ?? base.spelling[pc] ?? "";
    marks.set(n.midi, { role: rpc !== null && pc === rpc ? "root" : "tone", label, hand: n.hand, ...(n.midi === lowest ? { bass: true } : {}) });
  }
  return { ...base, marks };
}
