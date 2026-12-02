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

/** Marks for one item of an example. Chords mark their root; a scale marks the tonic. Keys are
 *  labelled with their spelled names (a lesson teaches the names; an exercise would not). */
export function overlayForItem(example: Pick<Example, "type" | "items">, index: number): Overlay | null {
  const item: ExampleItem | undefined = example.items[index];
  if (!item || item.midi.length === 0) return null;
  const root = example.type === "scale" ? nameToPc(example.items[0]?.notes[0] ?? "") : example.type === "interval" || example.type === "midi" ? null : rootPc(item.label);
  const marks = new Map<number, Mark>();
  const spelling: Record<number, string> = {};
  item.midi.forEach((m, i) => {
    const name = item.notes[i] ?? "";
    const pc = ((m % 12) + 12) % 12;
    marks.set(m, { role: root !== null && pc === root ? "root" : "tone", label: name });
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
