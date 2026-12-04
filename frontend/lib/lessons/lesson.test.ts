import { describe, expect, it } from "vitest";
import list from "./__fixtures__/lesson-list.json";
import triads from "./__fixtures__/lesson-triads.json";
import type { Example, LessonDetail, LessonList, LessonSummary } from "./api";
import {
  centreOfItem,
  eventsFor,
  exampleBeats,
  goalText,
  groupByLevel,
  itemAtBeat,
  overlayForItem,
  practiceHref,
  suggestNext,
  summaryCounts,
} from "./lesson";

// Contract check: if the API response drifts from the hand-written types, `npm run typecheck` fails.
const lessons: LessonList = list as LessonList;
const lesson: LessonDetail = triads as LessonDetail;
const ex = (i: number, s = 0): Example => lesson.sections[s]!.examples[i]!;
const summary = (over: Partial<LessonSummary>): LessonSummary => ({
  id: "x", title: "X", level: "beginner", summary: "", tags: [], prerequisites: [], unmet_prerequisites: [],
  status: "not_started", goals_met: 0, goals_total: 1, ...over,
});

describe("contract with the API", () => {
  it("lists the curriculum, untouched at first", () => {
    expect(lessons.items.length).toBeGreaterThanOrEqual(12);
    expect(lessons.items[0]!.unmet_prerequisites).toEqual([]);
    expect(lessons.items.every((i) => i.status === "not_started")).toBe(true);
  });
  it("a lesson carries engine-built examples and practice progress", () => {
    expect(ex(0).items[0]!.notes).toEqual(["C", "E", "G"]);
    expect(ex(0).items[0]!.midi).toEqual([60, 64, 67]);
    expect(lesson.practice[0]).toMatchObject({ kind: "triad_build", correct: 3, goal: 3, met: true });
    expect(lesson.status).toBe("in_progress");
  });
});

describe("wording and links", () => {
  it("goalText never exceeds the goal", () => {
    expect(goalText({ correct: 2, goal: 5 })).toBe("2 of 5");
    expect(goalText({ correct: 9, goal: 5 })).toBe("5 of 5");
  });
  it("practiceHref opens the theory screen on that exercise and level", () => {
    expect(practiceHref({ kind: "triad_build", difficulty: "beginner" })).toBe("/theory?kind=triad_build&level=beginner");
  });
});

describe("ordering", () => {
  it("groups by level in curriculum order and omits empty levels", () => {
    const g = groupByLevel([summary({ id: "a", level: "advanced" }), summary({ id: "b", level: "beginner" }), summary({ id: "c", level: "advanced" })]);
    expect(g.map((x) => x.level)).toEqual(["beginner", "advanced"]);
    expect(g[1]!.lessons.map((l) => l.id)).toEqual(["a", "c"]);
  });
  it("suggests the first unfinished lesson that is ready", () => {
    const items = [
      summary({ id: "a", status: "practised" }),
      summary({ id: "b", unmet_prerequisites: ["z"] }),
      summary({ id: "c", status: "in_progress" }),
    ];
    expect(suggestNext(items)!.id).toBe("c");
  });
  it("falls back to the first unfinished one, and to null when all are practised", () => {
    expect(suggestNext([summary({ id: "a", unmet_prerequisites: ["z"] })])!.id).toBe("a");
    expect(suggestNext([summary({ status: "practised" })])).toBeNull();
    expect(suggestNext([])).toBeNull();
  });
  it("counts practised lessons", () => {
    expect(summaryCounts([summary({ status: "practised" }), summary({})])).toEqual({ practised: 1, total: 2 });
  });
});

describe("overlayForItem", () => {
  it("marks every note of a chord, the root distinctly, with spelled names", () => {
    const o = overlayForItem(ex(1), 0)!; // C minor
    expect([...o.marks.keys()]).toEqual(ex(1).items[0]!.midi);
    expect([...o.marks.values()].map((m) => m.role)).toEqual(["root", "tone", "tone"]);
    expect([...o.marks.values()].map((m) => m.label)).toEqual(["C", "Eb", "G"]);
    expect(o.title).toBe("Cm");
  });
  it("a scale marks the current note, with the tonic as root", () => {
    const scale: Example = { type: "scale", caption: "", tempo: 120, play: [], items: [
      { label: "C", notes: ["C"], midi: [60], detail: "degree 1" },
      { label: "D", notes: ["D"], midi: [62], detail: "degree 2" },
    ] };
    expect(overlayForItem(scale, 0)!.marks.get(60)!.role).toBe("root");
    expect(overlayForItem(scale, 1)!.marks.get(62)!.role).toBe("tone");
  });
  it("an interval marks both notes as tones", () => {
    const iv: Example = { type: "interval", caption: "", tempo: 80, play: [], items: [{ label: "M3", notes: ["C", "E"], midi: [60, 64], detail: "M3" }] };
    expect([...overlayForItem(iv, 0)!.marks.values()].map((m) => m.role)).toEqual(["tone", "tone"]);
  });
  it("a slash chord marks the chord's root, not its bass", () => {
    const slash: Example = { type: "sequence", caption: "", tempo: 72, play: [], items: [{ label: "C/E", notes: ["E", "G", "C"], midi: [64, 67, 72], detail: "I6" }] };
    const roles = [...overlayForItem(slash, 0)!.marks.entries()].map(([m, k]) => [m % 12, k.role]);
    expect(roles).toEqual([[4, "tone"], [7, "tone"], [0, "root"]]);
  });
  it("returns nothing for a missing item", () => {
    expect(overlayForItem(ex(0), 5)).toBeNull();
  });
});

describe("playback helpers", () => {
  const seq: Example = { type: "sequence", caption: "", tempo: 72, items: [], play: [
    { notes: [60], start: 0, duration: 2, item: 0 }, { notes: [62], start: 2, duration: 2, item: 1 }, { notes: [64], start: 4, duration: 2, item: 2 },
  ] };
  it("converts steps to scheduled events", () => {
    expect(eventsFor(seq)).toEqual([{ notes: [60], start: 0, duration: 2 }, { notes: [62], start: 2, duration: 2 }, { notes: [64], start: 4, duration: 2 }]);
  });
  it("finds the sounding item at a beat", () => {
    expect([0, 1.99, 2, 3.5, 4, 99].map((b) => itemAtBeat(seq, b))).toEqual([0, 0, 1, 1, 2, 2]);
    expect(itemAtBeat({ play: [] }, 3)).toBe(0);
  });
  it("totals the length", () => {
    expect(exampleBeats(seq)).toBe(6);
    expect(exampleBeats({ play: [] })).toBe(0);
  });
  it("centres on the middle of an item", () => {
    expect(centreOfItem({ midi: [60, 64, 67] })).toBe(64);
    expect(centreOfItem({ midi: [] })).toBeNull();
  });
});

import { barOfItem, exampleRun, meterOf } from "./lesson";

describe("examples in a time signature", () => {
  const meter = {
    time_signature: [3, 4], bar_beats: 3, total_beats: 6, bars: 2,
    click: [{ at: 0, accent: true }, { at: 1, accent: false }, { at: 2, accent: false }],
    counting: ["1", "2", "3"], felt_beat: 1, felt_name: "quarter", compound: false, groups: [1, 1, 1], loop: false,
  };
  const example = {
    meter,
    play: [
      { notes: [60, 64, 67], start: 0, duration: 3, item: 0, bar: 1, count: 1 },
      { notes: [65, 69, 72], start: 3, duration: 3, item: 1, bar: 2, count: 1 },
    ],
    comping: [
      { midi: 48, hand: "L" as const, start_beat: 0, duration_beats: 1, chord_index: 0, velocity: 78 },
      { midi: 60, hand: "R" as const, start_beat: 1, duration_beats: 1, chord_index: 0, velocity: 62 },
    ],
  };

  it("has no run for an example without a meter", () => {
    expect(meterOf({ meter: null })).toBeNull();
    expect(exampleRun({ meter: null, play: [], comping: [] }, 60, { countIn: true, style: "feel" })).toBeNull();
  });
  it("counts a bar in, then clicks every beat of every bar", () => {
    const run = exampleRun(example, 60, { countIn: true, style: "feel" })!;
    expect(run.leadSeconds).toBe(3);
    expect(run.clicks.filter((c) => c.countIn)).toHaveLength(3);
    const music = run.clicks.filter((c) => !c.countIn);
    expect(music.map((c) => c.time)).toEqual([3, 4, 5, 6, 7, 8]);
    expect(music.map((c) => c.accent)).toEqual([true, false, false, true, false, false]);
  });
  it("plays the comping pattern in feel style and the held chords in block style", () => {
    const feel = exampleRun(example, 60, { countIn: false, style: "feel" })!;
    expect(feel.notes).toEqual([
      { midi: 48, startSeconds: 0, durationSeconds: 1 },
      { midi: 60, startSeconds: 1, durationSeconds: 1 },
    ]);
    const block = exampleRun(example, 60, { countIn: false, style: "block" })!;
    expect(block.notes).toHaveLength(6);
    expect(block.notes[3]).toEqual({ midi: 65, startSeconds: 3, durationSeconds: 3 });
  });
  it("falls back to the held chords when the lesson gives no pattern", () => {
    const run = exampleRun({ ...example, comping: [] }, 60, { countIn: false, style: "feel" })!;
    expect(run.notes).toHaveLength(6);
  });
  it("lays several passes end to end with no gap, for a vamp", () => {
    const run = exampleRun(example, 120, { countIn: true, style: "block", passes: 3 })!;
    expect(run.passSeconds).toBe(3);
    const music = run.clicks.filter((c) => !c.countIn);
    expect(music).toHaveLength(18);
    expect(music[6]!.time).toBeCloseTo(1.5 + 3, 6);
    expect(Math.max(...run.notes.map((n) => n.startSeconds))).toBeCloseTo(2 * 3 + 1.5, 6);
  });
  it("says which bar an item starts in", () => {
    expect(barOfItem(example, 1)).toBe(2);
    expect(barOfItem({ play: [{ notes: [60], start: 0, duration: 2, item: 0 }] }, 0)).toBeNull();
  });
});

import { handsOf, hasRoll, rollNotes } from "./lesson";

describe("two hands in an example", () => {
  // C13 voiced for two hands: root and 7th low, 3rd and colour notes wide on top.
  const c13 = {
    label: "C13", notes: ["C3", "Bb3", "E4", "A4", "D5"], midi: [48, 58, 64, 69, 74], detail: null,
    left: [48, 58], right: [64, 69, 74], left_notes: ["C3", "Bb3"], right_notes: ["E4", "A4", "D5"], two_hand: true,
  };

  it("marks each key with its hand, and the lowest note as the bass", () => {
    const overlay = overlayForItem({ type: "sequence", items: [c13] }, 0)!;
    expect(overlay.marks.get(48)).toMatchObject({ role: "root", hand: "L", bass: true });
    expect(overlay.marks.get(58)).toMatchObject({ hand: "L" });
    expect(overlay.marks.get(58)?.bass).toBeUndefined();
    expect(overlay.marks.get(74)).toMatchObject({ hand: "R" });
  });
  it("draws no hand badges for a plain one-hand chord or an old response without hand data", () => {
    const triad = { label: "C", notes: ["C4", "E4", "G4"], midi: [60, 64, 67], detail: null, left: [], right: [60, 64, 67], two_hand: false };
    expect(handsOf(triad)).toBeNull();
    expect(overlayForItem({ type: "chord", items: [triad] }, 0)!.marks.get(60)?.hand).toBeUndefined();
    expect(handsOf({})).toBeNull();
  });
  it("shows hands when both hands have notes, even if the engine did not flag two_hand", () => {
    expect(handsOf({ left: [48], right: [64, 67] })?.get(48)).toBe("L");
  });

  it("colours the roll from each step's own hands, not from a guess at middle C", () => {
    // The left hand plays a 7th ABOVE middle C here: a split at 60 would call it the right hand.
    const notes = rollNotes({ comping: [], play: [{ notes: [48, 62, 76], start: 0, duration: 2, item: 0, left: [48, 62], right: [76] }] });
    expect(notes.map((n) => n.hand)).toEqual(["L", "L", "R"]);
  });
  it("falls back to the middle C split for an old response with no hand data", () => {
    const notes = rollNotes({ comping: [], play: [{ notes: [48, 64], start: 0, duration: 1, item: 0 }] });
    expect(notes.map((n) => n.hand)).toEqual(["L", "R"]);
  });
  it("uses the comping pattern's hands when there is one", () => {
    const notes = rollNotes({
      comping: [{ midi: 70, hand: "L", start_beat: 1, duration_beats: 1, chord_index: 2, velocity: 70 }],
      play: [{ notes: [48], start: 0, duration: 4, item: 0 }],
    });
    expect(notes).toEqual([{ midi: 70, start: 1, length: 1, hand: "L", item: 2 }]);
  });
  it("shows a roll for clips, grooves and two-hand chords, but not a plain chord", () => {
    const plain = { label: "C", notes: [], midi: [60], detail: null };
    expect(hasRoll({ type: "chord", comping: [], items: [plain] })).toBe(false);
    expect(hasRoll({ type: "midi", comping: [], items: [plain] })).toBe(true);
    expect(hasRoll({ type: "sequence", comping: [{ midi: 48, hand: "L", start_beat: 0, duration_beats: 1, chord_index: 0, velocity: 78 }], items: [plain] })).toBe(true);
    expect(hasRoll({ type: "sequence", comping: [], items: [c13] })).toBe(true);
  });
});

import { overlayAtBeat, soundingAt } from "./lesson";

describe("following a groove note by note", () => {
  const comping = [
    { midi: 48, hand: "L" as const, start_beat: 0, duration_beats: 1, chord_index: 0, velocity: 80 },
    { midi: 52, hand: "L" as const, start_beat: 1, duration_beats: 1, chord_index: 0, velocity: 70 }, // the bass walks up
    { midi: 64, hand: "R" as const, start_beat: 1, duration_beats: 0.5, chord_index: 0, velocity: 60 },
  ];
  const item = { label: "C", notes: ["C3", "E3", "E4"], midi: [48, 52, 64], detail: null };
  const example = { type: "sequence" as const, items: [item], comping, play: [{ notes: [48, 52, 64], start: 0, duration: 4, item: 0 }] };
  const rolls = rollNotes(example);

  it("says what is sounding at a beat", () => {
    expect(soundingAt(rolls, 0.5).map((n) => n.midi)).toEqual([48]);
    expect(soundingAt(rolls, 1.2).map((n) => n.midi).sort()).toEqual([52, 64]);
  });
  it("keeps the last strike lit in the gap before the next one", () => {
    expect(soundingAt(rolls, 1.7).map((n) => n.midi)).toEqual([52]); // the right-hand note has ended
    expect(soundingAt(rolls, 3).map((n) => n.midi).sort()).toEqual([52, 64]); // nothing sounds, so the last strike stays lit
  });
  it("puts the hand that is playing on each key as the bass walks", () => {
    const a = overlayAtBeat(example, 0, 0.5)!;
    expect([...a.marks.keys()]).toEqual([48]);
    const b = overlayAtBeat(example, 0, 1.2)!;
    expect(b.marks.get(52)).toMatchObject({ hand: "L", bass: true });
    expect(b.marks.get(64)).toMatchObject({ hand: "R" });
    expect(b.marks.get(48)).toBeUndefined();
  });
  it("is just the chord when there is no groove", () => {
    expect(overlayAtBeat({ ...example, comping: [] }, 0, 1.2)!.marks.size).toBe(3);
  });
});
