import { describe, expect, it } from "vitest";
import { FIT_BELOW, KEY_WIDTH_MIN, fitKeyWidth, isFitted } from "./fit";

describe("fitting the keys to the screen", () => {
  it("fills a portrait phone with a whole number of white keys", () => {
    const w = fitKeyWidth(360, 38);
    expect(w).toBe(36);
    expect(Math.round((360 / w) * 100) / 100).toBe(10);
  });
  it("shows two octaves on a wider phone", () => {
    expect(fitKeyWidth(600, 38)).toBe(40);
  });
  it("keeps the chosen size on a wide screen", () => {
    expect(fitKeyWidth(FIT_BELOW, 44)).toBe(44);
    expect(fitKeyWidth(1200, 30)).toBe(30);
  });
  it("never goes below the smallest playable key, and ignores bad widths", () => {
    expect(fitKeyWidth(200, 38)).toBeGreaterThanOrEqual(KEY_WIDTH_MIN);
    expect(fitKeyWidth(0, 38)).toBe(38);
    expect(fitKeyWidth(Number.NaN, 38)).toBe(38);
  });
  it("knows when it is fitting", () => {
    expect(isFitted(390)).toBe(true);
    expect(isFitted(900)).toBe(false);
    expect(isFitted(0)).toBe(false);
  });
});

import { chooseView, whiteSpan } from "./fit";

describe("a window onto the keyboard", () => {
  it("counts the white keys a span covers", () => {
    expect(whiteSpan({ low: 60, high: 72 }).whites).toBe(8); // C4 to C5, inclusive
  });
  it("makes the keys as big as fits so the whole progression shows", () => {
    const v = chooseView(390, 38, { low: 48, high: 67 }); // C3 to G4, with a key of padding each side
    expect(v.mode).toBe("span");
    expect(v.keyWidth).toBeGreaterThanOrEqual(22);
    if (v.mode === "span") expect(v.keyWidth * v.whites).toBeLessThanOrEqual(390);
  });
  it("caps the key size on a wide screen", () => {
    expect(chooseView(1400, 38, { low: 60, high: 72 }).keyWidth).toBe(84);
  });
  it("follows the music when the range is too wide to show at a playable size", () => {
    const v = chooseView(360, 38, { low: 36, high: 96 });
    expect(v.mode).toBe("follow");
    expect(v.keyWidth).toBe(40);
  });
  it("falls back to the usual sizing without a span", () => {
    expect(chooseView(390, 38, null)).toEqual({ mode: "free", keyWidth: 39 });
    expect(chooseView(1000, 38, undefined)).toEqual({ mode: "free", keyWidth: 38 });
  });
});

import { THREE_OCTAVES, octaveView } from "./fit";

describe("three octaves on a phone", () => {
  it("shows at least 21 white keys filling the width, around the music", () => {
    const v = octaveView(360, { low: 55, high: 76 });
    expect(v.mode).toBe("span");
    if (v.mode === "span") {
      expect(v.whites).toBeGreaterThanOrEqual(THREE_OCTAVES);
      expect(v.keyWidth * v.whites).toBeLessThanOrEqual(360);
      expect(v.start).toBeGreaterThanOrEqual(0);
      expect(v.start + v.whites).toBeLessThanOrEqual(52);
    }
  });
  it("widens for music wider than three octaves, and copes with no music", () => {
    const wide = octaveView(360, { low: 28, high: 100 });
    if (wide.mode === "span") expect(wide.whites).toBeGreaterThan(21);
    expect(octaveView(360, null).mode).toBe("span");
  });
});
