/** Turning a short MIDI file into a lesson example. Runs in the browser: the file never leaves the
 *  author's device, only the notes of the clip are saved with the lesson. The server checks them
 *  again and builds the example (parts, bars, click), so nothing here is trusted. */

import { MidiError, type ParsedMidi, parseMidi } from "@/lib/midi/smf";

export const CLIP_MAX_NOTES = 400;
export const CLIP_MAX_MOMENTS = 96; // notes that start together are one part of the example
export const CLIP_MAX_BARS = 32;
export const CLIP_MAX_BEATS = 128;
const GROUP_EPS = 0.04; // beats; the same rule the server uses

export type ClipOptions = {
  /** Only this track (its index in the file), or every pitched track when null. */
  track?: number | null;
  /** Stop after this many bars (default 16). */
  maxBars?: number;
};

export type Clip = {
  /** Flat list: pitch, start (beats), length (beats), velocity, for every note. */
  notes: number[];
  tempo: number;
  time_signature: [number, number];
  summary: { notes: number; bars: number; moments: number; trimmed: boolean; tracks: number };
};

const round3 = (x: number): number => Math.round(x * 1000) / 1000;
const isPow2 = (n: number): boolean => n > 0 && (n & (n - 1)) === 0;

/** The pitched tracks a file offers, for a "which track" choice. */
export function pitchedTracks(m: ParsedMidi): { index: number; label: string; notes: number }[] {
  return m.tracks
    .filter((t) => t.noteCount > 0 && !t.drumsOnly)
    .map((t) => ({ index: t.index, label: t.name?.trim() || `Track ${t.index + 1}`, notes: t.noteCount }));
}

export function clipFromParsed(m: ParsedMidi, opts: ClipOptions = {}): Clip {
  const ts0 = m.timeSignatures[0];
  const [num, den] = ts0 && isPow2(ts0.denominator) && ts0.numerator >= 1 && ts0.numerator <= 16 ? [ts0.numerator, ts0.denominator] : [4, 4];
  const barBeats = (num * 4) / den;
  const maxBars = Math.min(opts.maxBars ?? 16, CLIP_MAX_BARS, Math.floor(CLIP_MAX_BEATS / barBeats));
  const limit = maxBars * barBeats;
  const drums = new Set(m.tracks.filter((t) => t.drumsOnly).map((t) => t.index));
  const pitched = m.notes.filter(
    (n) => !drums.has(n.track) && (opts.track == null || n.track === opts.track) && n.note >= 21 && n.note <= 108,
  );
  if (pitched.length === 0) throw new MidiError("empty", "There are no piano notes in this file" + (opts.track != null ? " on that track." : "."));

  const ppq = m.ppq;
  let trimmed = false;
  const kept: { pitch: number; start: number; length: number; vel: number }[] = [];
  for (const n of pitched) {
    const start = n.startTick / ppq;
    if (start >= limit - 1e-6) { trimmed = true; continue; }
    let length = Math.max(0.05, (n.endTick - n.startTick) / ppq);
    if (start + length > limit) { length = limit - start; trimmed = true; }
    kept.push({ pitch: n.note, start: round3(start), length: round3(length), vel: Math.min(127, Math.max(1, n.velocity || 80)) });
  }
  kept.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
  if (kept.length > CLIP_MAX_NOTES) { kept.length = CLIP_MAX_NOTES; trimmed = true; }

  // Start at the first bar line the music reaches, so a clip that opens with rests still counts in.
  const firstBar = Math.floor((kept[0]?.start ?? 0) / barBeats) * barBeats;
  if (firstBar > 0) for (const n of kept) n.start = round3(n.start - firstBar);

  let moments = 0;
  let last = -Infinity;
  for (const n of kept) if (n.start - last > GROUP_EPS) { moments++; last = n.start; }
  if (moments > CLIP_MAX_MOMENTS) {
    throw new MidiError("too_large", `This clip has ${moments} separate moments; a lesson example can show ${CLIP_MAX_MOMENTS}. Choose one track, or use a shorter file.`);
  }
  const end = kept.reduce((e, n) => Math.max(e, n.start + n.length), 0);
  const bpm = m.tempoChanges[0]?.bpm ?? 100;
  return {
    notes: kept.flatMap((n) => [n.pitch, n.start, n.length, n.vel]),
    tempo: Math.min(220, Math.max(30, Math.round(bpm))),
    time_signature: [num, den],
    summary: {
      notes: kept.length,
      bars: Math.max(1, Math.ceil(end / barBeats - 1e-6)),
      moments,
      trimmed,
      tracks: new Set(pitched.map((n) => n.track)).size,
    },
  };
}

/** Read a .mid file chosen by the author. Throws MidiError with a message fit to show. */
export async function readClip(file: File, opts: ClipOptions = {}): Promise<{ clip: Clip; tracks: ReturnType<typeof pitchedTracks> }> {
  if (file.size > 200 * 1024) throw new MidiError("too_large", "Lesson clips should be short: this file is over 200 KB. Trim it to a few bars first.");
  const parsed = parseMidi(new Uint8Array(await file.arrayBuffer()));
  return { clip: clipFromParsed(parsed, opts), tracks: pitchedTracks(parsed) };
}
