import { describe, expect, it } from "vitest";
import { barsText, feelOf, feltTempo, feltTempoText, meterChoices, meterLabel, parseMeter, positionAt, stepWhen } from "./meter";

const v = (o: object) => ({ time_signature: [4, 4], total_beats: 16, ...o }) as never;

describe("feel", () => {
  it("counts plain meters 1 2 3 4 and keeps the quarter as the beat", () => {
    const f = feelOf(v({}));
    expect(f.counting).toEqual(["1", "2", "3", "4"]);
    expect(f.felt_beat).toBe(1);
    expect(feltTempoText(80, f)).toBeNull();
  });
  it("counts 6/8 as two beats of three and reads the tempo in dotted quarters", () => {
    const f = feelOf(v({ time_signature: [6, 8], total_beats: 12 }));
    expect(f.counting).toEqual(["1", "la", "li", "2", "la", "li"]);
    expect(f.compound).toBe(true);
    expect(f.felt_beat).toBe(1.5);
    expect(feltTempo(90, f.felt_beat)).toBe(60);
    expect(feltTempoText(90, f)).toBe("60 dotted quarter beats a minute");
  });
  it("groups odd meters", () => {
    expect(feelOf(v({ time_signature: [5, 4], total_beats: 10 })).counting).toEqual(["1", "2", "3", "1", "2"]);
    expect(feelOf(v({ time_signature: [7, 8], total_beats: 7 })).counting).toEqual(["1", "2", "1", "2", "1", "2", "3"]);
  });
  it("prefers what the server sent", () => {
    const f = feelOf(v({ time_signature: [6, 8], total_beats: 6, counting: ["a", "b"], felt_beat: 3, felt_name: "x", groups: [3, 3] }));
    expect(f.counting).toEqual(["a", "b"]);
    expect(f.felt_beat).toBe(3);
  });
});

describe("position in the bar", () => {
  it("finds the bar and the pulse in 3/4", () => {
    const m = v({ time_signature: [3, 4], total_beats: 12 });
    expect(positionAt(m, 0)).toMatchObject({ bar: 1, pulse: 1, pulses: 3, bars: 4 });
    expect(positionAt(m, 2.2)).toMatchObject({ bar: 1, pulse: 3 });
    expect(positionAt(m, 3)).toMatchObject({ bar: 2, pulse: 1 });
    expect(positionAt(m, 11.9)).toMatchObject({ bar: 4, pulse: 3 });
  });
  it("uses the eighth-note pulses of 6/8 and 7/8", () => {
    const six = v({ time_signature: [6, 8], total_beats: 6 });
    expect(positionAt(six, 1.5)).toMatchObject({ bar: 1, pulse: 4, pulses: 6 });
    const seven = v({ time_signature: [7, 8], total_beats: 7 });
    expect(positionAt(seven, 3.5)).toMatchObject({ bar: 2, pulse: 1, pulses: 7 });
    expect(positionAt(seven, 2.5)).toMatchObject({ bar: 1, pulse: 6 });
  });
  it("stays on the last pulse after the end", () => {
    expect(positionAt(v({ total_beats: 8 }), 99)).toMatchObject({ bar: 2, pulse: 4 });
  });
});

describe("wording", () => {
  it("says how long a chord lasts", () => {
    expect(barsText(1)).toBe("1 bar");
    expect(barsText(2)).toBe("2 bars");
    expect(barsText(0.5)).toBe("half a bar");
    expect(barsText(1.5)).toBe("1½ bars");
  });
  it("says where a chord falls", () => {
    expect(stepWhen({ bar: 2, count: 1, bars: 1, duration: 4 })).toBe("Bar 2 · count 1 · 1 bar");
    expect(stepWhen({ bar: 1, count: 4, bars: 0.5, duration: 3 })).toBe("Bar 1 · count 4 · half a bar");
    expect(stepWhen({ duration: 4 })).toBe("4 beats");
  });
  it("lists meters and parses them", () => {
    expect(meterLabel([6, 8])).toBe("6/8");
    expect(parseMeter("6/8")).toEqual([6, 8]);
    expect(parseMeter("6/7")).toBeNull();
    expect(meterChoices([4, 4])).toHaveLength(8);
    expect(meterChoices([11, 8])[0]).toEqual([11, 8]);
  });
});
