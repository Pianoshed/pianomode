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
