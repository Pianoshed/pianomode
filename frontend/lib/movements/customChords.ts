/** Writing a chord progression by hand for the movement library: "Dm7 G7:2 Cmaj7:6" means Dm7 for a
 *  bar, G7 for 2 beats, Cmaj7 for 6. The number after a colon is quarter-note beats; without one a
 *  chord lasts a bar. The server checks every symbol with the theory engine. */

export type CustomChord = { symbol: string; beats: number };
export const MAX_CUSTOM_CHORDS = 16;

export const METERS = ["4/4", "3/4", "2/4", "6/8", "12/8", "5/4", "7/8"];
export const barBeats = (ts: string): number => {
  const [n, d] = ts.split("/").map(Number);
  return n && d ? (n * 4) / d : 4;
};

export function parseCustomChords(text: string, bar: number): { chords: CustomChord[]; problem: string | null } {
  const parts = text.split(/[\s,|]+/).filter(Boolean);
  if (parts.length === 0) return { chords: [], problem: "Type at least one chord, for example Dm7 G7 Cmaj7." };
  if (parts.length > MAX_CUSTOM_CHORDS) return { chords: [], problem: `At most ${MAX_CUSTOM_CHORDS} chords.` };
  const chords: CustomChord[] = [];
  for (const part of parts) {
    const i = part.lastIndexOf(":");
    const symbol = i > 0 ? part.slice(0, i) : part;
    const beats = i > 0 ? Number(part.slice(i + 1)) : bar;
    if (!Number.isFinite(beats) || beats <= 0 || beats > 32) return { chords: [], problem: `"${part}": beats after the colon must be a number from 0.5 to 32.` };
    chords.push({ symbol, beats });
  }
  return { chords, problem: null };
}

/** The inverse, for editing a saved movement. Beats equal to a bar are left out. */
export const customChordsText = (chords: readonly CustomChord[], bar: number): string =>
  chords.map((c) => (Math.abs(c.beats - bar) < 1e-9 ? c.symbol : `${c.symbol}:${c.beats}`)).join(" ");
