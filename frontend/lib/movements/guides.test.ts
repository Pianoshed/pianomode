import { describe, expect, it } from "vitest";
import type { Step } from "./api";
import { focusSpan, guidesFor, pairMoves, progressionSpan } from "./guides";

const step = (left: number[], right: number[]) => ({ left, right }) as Step;
const both = { L: true, R: true };

describe("voice movement", () => {
  it("shows how each note moves and which stay", () => {
    // C E G -> B D G : C->B, E->D, G holds
    const { moves, holds } = pairMoves([60, 64, 67], [59, 62, 67]);
    expect(moves).toEqual([[60, 59], [64, 62]]);
    expect(holds).toEqual([67]);
  });
  it("pairs the nearest notes, not the first ones", () => {
    expect(pairMoves([60, 72], [71]).moves).toEqual([[72, 71]]);
  });
  it("gives no arrow to a note with no partner", () => {
    expect(pairMoves([60], [62, 65]).moves).toEqual([[60, 62]]);
  });
});

describe("guides for a chord", () => {
  const prev = step([48], [60, 64, 67]);
  const cur = step([53], [60, 65, 69]);
  const next = step([55], [59, 62, 67]);
  it("trails what was played and rings what is coming, per hand", () => {
    const g = guidesFor(prev, cur, next, both);
    expect(g.prev).toEqual([{ midi: 48, hand: "L" }, { midi: 64, hand: "R" }, { midi: 67, hand: "R" }]);
    expect(g.next.map((n) => n.midi)).toEqual([55, 59, 62, 67]);
    expect(g.holds).toEqual([{ midi: 60, hand: "R" }]);
    expect(g.moves).toContainEqual({ from: 48, to: 53, hand: "L" });
    expect(g.moves).toContainEqual({ from: 64, to: 65, hand: "R" });
  });
  it("leaves out a hand that is switched off", () => {
    const g = guidesFor(prev, cur, next, { L: false, R: true });
    expect([...g.prev, ...g.next, ...g.holds].every((n) => n.hand === "R")).toBe(true);
  });
  it("has no trail or arrows on the first chord", () => {
    const g = guidesFor(null, cur, next, both);
    expect(g.prev).toEqual([]);
    expect(g.moves).toEqual([]);
  });
});

describe("range", () => {
  const steps = [step([48], [60, 64]), step([43], [62, 71])];
  it("spans the whole progression for the hands in use", () => {
    expect(progressionSpan(steps, both)).toEqual({ low: 43, high: 71 });
    expect(progressionSpan(steps, { L: false, R: true })).toEqual({ low: 60, high: 71 });
    expect(progressionSpan([], both)).toBeNull();
  });
  it("spans the chord before, now and after", () => {
    expect(focusSpan(null, steps[0]!, steps[1]!, both)).toEqual({ low: 43, high: 71 });
    expect(focusSpan(null, steps[0]!, null, both)).toEqual({ low: 48, high: 64 });
  });
});
