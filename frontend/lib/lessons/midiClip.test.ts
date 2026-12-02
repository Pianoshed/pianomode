import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseMidi } from "@/lib/midi/smf";
import { CLIP_MAX_MOMENTS, clipFromParsed, pitchedTracks } from "./midiClip";

const fixture = (name: string) => parseMidi(new Uint8Array(readFileSync(join(__dirname, "../midi/__fixtures__", name))));

describe("clipFromParsed", () => {
  it("turns the C-Am-F-G fixture into a flat note list in beats", () => {
    const clip = clipFromParsed(fixture("c-am-f-g.mid"));
    expect(clip.notes.length % 4).toBe(0);
    expect(clip.summary.notes).toBe(clip.notes.length / 4);
    expect(clip.time_signature[0] * 4 / clip.time_signature[1]).toBeGreaterThan(0);
    for (let i = 0; i < clip.notes.length; i += 4) {
      expect(clip.notes[i]).toBeGreaterThanOrEqual(21);
      expect(clip.notes[i + 1]).toBeGreaterThanOrEqual(0);
      expect(clip.notes[i + 2]).toBeGreaterThan(0);
    }
    expect(clip.tempo).toBeGreaterThanOrEqual(30);
    expect(clip.tempo).toBeLessThanOrEqual(220);
  });

  it("can be limited to one track and to a number of bars", () => {
    const m = fixture("c-am-f-g.mid");
    const first = pitchedTracks(m)[0]!;
    const one = clipFromParsed(m, { track: first.index, maxBars: 1 });
    expect(one.summary.bars).toBe(1);
    expect(one.summary.moments).toBeLessThanOrEqual(CLIP_MAX_MOMENTS);
  });

  it("refuses a file with no piano notes on the chosen track", () => {
    expect(() => clipFromParsed(fixture("c-am-f-g.mid"), { track: 99 })).toThrow(/no piano notes/);
  });
});
