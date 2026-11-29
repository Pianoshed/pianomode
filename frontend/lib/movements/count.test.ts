import { describe, expect, it } from "vitest";
import { barLengths, clicksFor, countInLength, ticksOf } from "./count";

const v = (o: object) => ({ time_signature: [4, 4], total_beats: 16, ...o }) as never;

describe("bars", () => {
  it("falls back to the time signature", () => {
    expect(barLengths(v({ time_signature: [6, 8], total_beats: 12 }))).toEqual([6, 6]);
  });
  it("honours a per-bar list and repeats the last length", () => {
    expect(barLengths(v({ bar_beats: [3, 4], total_beats: 11 }))).toEqual([3, 4, 4]);
  });
  it("honours a single number", () => {
    expect(barLengths(v({ bar_beats: 3, total_beats: 9 }))).toEqual([3, 3, 3]);
    expect(countInLength(v({ bar_beats: 3, total_beats: 9 }))).toBe(3);
  });
});

describe("clicks", () => {
  it("counts three beats in 3/4, accenting the bar line", () => {
    const c = clicksFor(v({ bar_beats: 3, total_beats: 6 }), 0, 60, true);
    expect(c.filter((x) => x.countIn).map((x) => x.time)).toEqual([0, 1, 2]);
    expect(c.filter((x) => !x.countIn).map((x) => [x.time, x.accent])).toEqual([[3, true], [4, false], [5, false], [6, true], [7, false], [8, false]]);
  });
  it("uses the server's click list when given", () => {
    const t = ticksOf(v({ total_beats: 6, bar_beats: 6, click: [0, { beat: 3, accent: false }, { start_beat: 4.5 }] }));
    expect(t).toEqual([{ beat: 0, accent: true }, { beat: 3, accent: false }, { beat: 4.5, accent: false }]);
  });
  it("has no count-in when starting mid-piece", () => {
    const c = clicksFor(v({ total_beats: 8 }), 4, 60, true);
    expect(c.some((x) => x.countIn)).toBe(false);
    expect(c[0]).toMatchObject({ time: 0, beat: 4, accent: true });
  });
});
