import { describe, expect, it } from "vitest";
import { barBeats, customChordsText, parseCustomChords } from "./customChords";

describe("custom chords", () => {
  it("gives each chord a bar unless beats are written", () => {
    expect(parseCustomChords("Dm7 G7:2 Cmaj7:6", 4).chords).toEqual([
      { symbol: "Dm7", beats: 4 }, { symbol: "G7", beats: 2 }, { symbol: "Cmaj7", beats: 6 },
    ]);
  });
  it("accepts commas and bars as separators", () => {
    expect(parseCustomChords("C | Am, F G", 4).chords.map((c) => c.symbol)).toEqual(["C", "Am", "F", "G"]);
  });
  it("explains what is wrong", () => {
    expect(parseCustomChords("", 4).problem).toMatch(/at least one/i);
    expect(parseCustomChords("C:x", 4).problem).toMatch(/beats/);
    expect(parseCustomChords(Array(17).fill("C").join(" "), 4).problem).toMatch(/At most/);
  });
  it("knows how long a bar is and round-trips", () => {
    expect(barBeats("6/8")).toBe(3);
    expect(barBeats("4/4")).toBe(4);
    const text = "Dm7 G7:2 Cmaj7:6";
    expect(customChordsText(parseCustomChords(text, 4).chords, 4)).toBe(text);
  });
});
