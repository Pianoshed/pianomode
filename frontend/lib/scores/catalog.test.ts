import { describe, expect, it } from "vitest";
import { parseMidi } from "@/lib/midi/smf";
import { CATEGORIES, SCORES, findScore, scoreToMidi } from "./catalog";
import { crc32, makeZip } from "./zip";

describe("score catalogue", () => {
  it("has more than a thousand scores with unique, URL-safe ids", () => {
    expect(SCORES.length).toBeGreaterThan(1000);
    expect(new Set(SCORES.map((s) => s.id)).size).toBe(SCORES.length);
    for (const s of SCORES) expect(s.id).toMatch(/^[a-z0-9-]{3,80}$/);
    for (const c of CATEGORIES) expect(SCORES.some((s) => s.category === c)).toBe(true);
  });

  it("writes a valid MIDI file for every score, with notes on the piano", () => {
    for (const s of SCORES) {
      const bytes = scoreToMidi(s);
      const parsed = parseMidi(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
      expect(parsed.notes.length, s.id).toBeGreaterThan(8);
      for (const n of parsed.notes) {
        expect(n.note, s.id).toBeGreaterThanOrEqual(21);
        expect(n.note, s.id).toBeLessThanOrEqual(108);
      }
    }
  });

  it("finds a score by id", () => {
    expect(findScore("ii-v-i-ext-c-block")?.title).toContain("C");
    expect(findScore("nope")).toBeUndefined();
  });
});

describe("zip", () => {
  it("computes the standard CRC-32", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
  it("produces an archive with the right entry count", () => {
    const z = makeZip([{ name: "a.mid", data: new Uint8Array([1, 2, 3]) }, { name: "b.mid", data: new Uint8Array([4]) }]);
    expect(new DataView(z.buffer).getUint16(z.length - 22 + 10, true)).toBe(2);
  });
});
