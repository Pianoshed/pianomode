import { describe, expect, it } from "vitest";
import { barLengths, clicksFor, countInLength, countInPulseAt, pulsesOf, ticksOf } from "./count";

const v = (o: object) => ({ time_signature: [4, 4], total_beats: 16, ...o }) as never;
const at = (ts: number[], bars = 1) => {
  const total = (ts[0]! * 4 * bars) / ts[1]!;
  return ticksOf(v({ time_signature: ts, total_beats: total })).map((t) => [t.beat, t.accent]);
};

describe("bars", () => {
  it("derives the bar from the time signature in quarter-note beats", () => {
    expect(barLengths(v({ time_signature: [6, 8], total_beats: 12 }))).toEqual([3, 3, 3, 3]);
    expect(barLengths(v({ time_signature: [7, 8], total_beats: 7 }))).toEqual([3.5, 3.5]);
    expect(barLengths(v({ time_signature: [5, 4], total_beats: 10 }))).toEqual([5, 5]);
    expect(barLengths(v({ time_signature: [3, 8], total_beats: 3 }))).toEqual([1.5, 1.5]);
  });
  it("honours a per-bar list and repeats the last length", () => {
    expect(barLengths(v({ bar_beats: [3, 4], total_beats: 11 }))).toEqual([3, 4, 4]);
  });
  it("honours a single number", () => {
    expect(barLengths(v({ bar_beats: 3, total_beats: 9 }))).toEqual([3, 3, 3]);
    expect(countInLength(v({ bar_beats: 3, total_beats: 9 }))).toBe(3);
  });
  it("does not round the count-in: 7/8 is 3.5 beats", () => {
    expect(countInLength(v({ time_signature: [7, 8], bar_beats: 3.5, total_beats: 7 }))).toBe(3.5);
  });
});

describe("clicks", () => {
  it("counts three beats in 3/4, accenting the bar line", () => {
    const c = clicksFor(v({ bar_beats: 3, time_signature: [3, 4], total_beats: 6 }), 0, 60, true);
    expect(c.filter((x) => x.countIn).map((x) => x.time)).toEqual([0, 1, 2]);
    expect(c.filter((x) => !x.countIn).map((x) => [x.time, x.accent])).toEqual([[3, true], [4, false], [5, false], [6, true], [7, false], [8, false]]);
  });
  it("clicks six eighths a bar in 6/8, accenting 1 and 4", () => {
    expect(at([6, 8])).toEqual([[0, true], [0.5, false], [1, false], [1.5, true], [2, false], [2.5, false]]);
  });
  it("groups 7/8 as 2+2+3 and 5/4 as 3+2", () => {
    expect(at([7, 8]).filter(([, a]) => a).map(([b]) => b)).toEqual([0, 1, 2]);
    expect(at([5, 4]).filter(([, a]) => a).map(([b]) => b)).toEqual([0, 3]);
  });
  it("clicks 12/8 in four groups of three, and 2/4 twice a bar", () => {
    expect(at([12, 8]).filter(([, a]) => a).map(([b]) => b)).toEqual([0, 1.5, 3, 4.5]);
    expect(at([2, 4])).toEqual([[0, true], [1, false]]);
  });
  it("repeats the bar's pattern for every bar", () => {
    expect(at([3, 4], 2).map(([b]) => b)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(at([6, 8], 2).filter(([, a]) => a).map(([b]) => b)).toEqual([0, 1.5, 3, 4.5]);
  });
  it("counts in one bar of the meter: six clicks for 6/8, tempo is quarter notes", () => {
    const c = clicksFor(v({ time_signature: [6, 8], total_beats: 3 }), 0, 60, true);
    const lead = c.filter((x) => x.countIn);
    expect(lead.map((x) => x.time)).toEqual([0, 0.5, 1, 1.5, 2, 2.5]);
    expect(lead.map((x) => x.accent)).toEqual([true, false, false, true, false, false]);
    expect(c.find((x) => !x.countIn)).toMatchObject({ time: 3, beat: 0, accent: true });
  });
  it("counts in 3.5 beats for 7/8", () => {
    const c = clicksFor(v({ time_signature: [7, 8], total_beats: 3.5 }), 0, 60, true);
    expect(c.filter((x) => x.countIn)).toHaveLength(7);
    expect(c.find((x) => !x.countIn)?.time).toBe(3.5);
  });
  it("uses the server's per-bar click pattern ({ at, accent })", () => {
    const server = { time_signature: [6, 8], bar_beats: 3, total_beats: 6, click: [{ at: 0, accent: true }, { at: 1.5, accent: true }] };
    expect(ticksOf(v(server))).toEqual([{ beat: 0, accent: true }, { beat: 1.5, accent: true }, { beat: 3, accent: true }, { beat: 4.5, accent: true }]);
  });
  it("reads a bare number as an offset, accenting the bar line", () => {
    expect(pulsesOf({ time_signature: [4, 4], click: [0, 2] })).toEqual([{ at: 0, accent: true }, { at: 2, accent: false }]);
  });
  it("has no count-in when starting mid-piece", () => {
    const c = clicksFor(v({ total_beats: 8 }), 4, 60, true);
    expect(c.some((x) => x.countIn)).toBe(false);
    expect(c[0]).toMatchObject({ time: 0, beat: 4, accent: true });
  });
  it("reports which count-in click is sounding", () => {
    const f = v({ time_signature: [6, 8], total_beats: 3 });
    expect([0, 0.4, 0.5, 1.4, 2.4, 2.9].map((b) => countInPulseAt(f, b))).toEqual([1, 1, 2, 3, 5, 6]);
  });
});
