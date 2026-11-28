import { describe, expect, it } from "vitest";
import { feedbackText, judgeItem } from "./playAlong";

const C_MAJOR = [60, 64, 67];

describe("judging a played item", () => {
  it("waits while nothing is held", () => {
    expect(judgeItem(C_MAJOR, [])).toEqual({ state: "waiting", missing: [0, 4, 7], extra: [] });
  });

  it("is partial while the right notes are still arriving", () => {
    const a = judgeItem(C_MAJOR, [60, 64]);
    expect(a.state).toBe("partial");
    expect(a.missing).toEqual([7]);
  });

  it("is correct when exactly the target is held", () => {
    expect(judgeItem(C_MAJOR, [60, 64, 67]).state).toBe("correct");
  });

  it("accepts any octave and any order", () => {
    expect(judgeItem(C_MAJOR, [79, 48, 52]).state).toBe("correct");
  });

  it("accepts a doubled note", () => {
    expect(judgeItem(C_MAJOR, [60, 72, 64, 67]).state).toBe("correct");
  });

  it("is wrong when a note outside the target is held, even if the target is also held", () => {
    const a = judgeItem(C_MAJOR, [60, 64, 67, 70]);
    expect(a.state).toBe("wrong");
    expect(a.extra).toEqual([10]);
    expect(a.missing).toEqual([]);
  });

  it("handles a single note and negative or high MIDI numbers", () => {
    expect(judgeItem([61], [61]).state).toBe("correct");
    expect(judgeItem([61], [62]).state).toBe("wrong");
    expect(judgeItem([21], [108 - 12 * 7 + 9]).state).toBe("correct");
  });

  it("is waiting for an empty target with nothing held", () => {
    expect(judgeItem([], []).state).toBe("waiting");
  });
});

describe("feedback text", () => {
  it("guides, then confirms", () => {
    expect(feedbackText(null, 3)).toMatch(/together/);
    expect(feedbackText(null, 1)).toMatch(/marked key/);
    expect(feedbackText(judgeItem(C_MAJOR, [60]), 3)).toMatch(/2 more/);
    expect(feedbackText(judgeItem(C_MAJOR, [60, 64]), 3)).toMatch(/one more/);
    expect(feedbackText(judgeItem(C_MAJOR, C_MAJOR), 3)).toMatch(/Correct/);
    expect(feedbackText(judgeItem(C_MAJOR, [61]), 3)).toMatch(/not in this one/);
  });
});
