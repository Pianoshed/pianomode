/** A catalogue of more than a thousand advanced practice scores, generated on the device.
 *
 *  These are original, algorithmically written exercises (jazz, gospel, modal and classical
 *  progressions in all twelve keys, plus scale, thirds and arpeggio etudes). They are not
 *  transcriptions of anyone's pieces, so they are free to use, export and share. Nothing is stored
 *  or fetched: a score is a small description, and its MIDI file is written only when asked for. */

import { type OutNote, type OutTrack, writeMidi } from "@/lib/midi/writer";

export const PPQ = 480;
export type Level = "intermediate" | "advanced";
export type Category = "Jazz" | "Blues" | "Gospel & neo-soul" | "Modal" | "Classical" | "Scale etudes" | "Arpeggio etudes";
export const CATEGORIES: readonly Category[] = ["Jazz", "Blues", "Gospel & neo-soul", "Modal", "Classical", "Scale etudes", "Arpeggio etudes"];
export const TEXTURES = ["block", "comp", "arpeggio"] as const;
export type Texture = (typeof TEXTURES)[number];

const TEXTURE_INFO: Record<Texture, { label: string; blurb: string }> = {
  block: { label: "Block chords", blurb: "Held chords: learn each voicing and the way it moves to the next." },
  comp: { label: "Comping", blurb: "Off-beat jazz rhythm: chords land on 1 and the 'and' of 2." },
  arpeggio: { label: "Rolling arpeggios", blurb: "Each chord broken into eighth notes, up and down." },
};

export const KEY_LIST: readonly { name: string; slug: string; pc: number }[] = [
  { name: "C", slug: "c", pc: 0 },
  { name: "D♭", slug: "db", pc: 1 },
  { name: "D", slug: "d", pc: 2 },
  { name: "E♭", slug: "eb", pc: 3 },
  { name: "E", slug: "e", pc: 4 },
  { name: "F", slug: "f", pc: 5 },
  { name: "F♯", slug: "fs", pc: 6 },
  { name: "G", slug: "g", pc: 7 },
  { name: "A♭", slug: "ab", pc: 8 },
  { name: "A", slug: "a", pc: 9 },
  { name: "B♭", slug: "bb", pc: 10 },
  { name: "B", slug: "b", pc: 11 },
];

// ---------------------------------------------------------------- chord qualities
type Quality = { sym: string; iv: readonly number[]; fifth: number };
const Q: Record<string, Quality> = {
  maj: { sym: "", iv: [0, 4, 7], fifth: 7 },
  m: { sym: "m", iv: [0, 3, 7], fifth: 7 },
  dim7: { sym: "dim7", iv: [0, 3, 6, 9], fifth: 6 },
  maj7: { sym: "maj7", iv: [0, 4, 7, 11], fifth: 7 },
  maj9: { sym: "maj9", iv: [0, 4, 7, 11, 14], fifth: 7 },
  "6/9": { sym: "6/9", iv: [0, 4, 7, 9, 14], fifth: 7 },
  "maj7#11": { sym: "maj7♯11", iv: [0, 4, 7, 11, 18], fifth: 7 },
  m6: { sym: "m6", iv: [0, 3, 7, 9], fifth: 7 },
  m7: { sym: "m7", iv: [0, 3, 7, 10], fifth: 7 },
  m9: { sym: "m9", iv: [0, 3, 7, 10, 14], fifth: 7 },
  m11: { sym: "m11", iv: [0, 3, 7, 10, 14, 17], fifth: 7 },
  mMaj7: { sym: "m(maj7)", iv: [0, 3, 7, 11], fifth: 7 },
  m7b5: { sym: "m7♭5", iv: [0, 3, 6, 10], fifth: 6 },
  "7": { sym: "7", iv: [0, 4, 7, 10], fifth: 7 },
  "9": { sym: "9", iv: [0, 4, 7, 10, 14], fifth: 7 },
  "13": { sym: "13", iv: [0, 4, 7, 10, 14, 21], fifth: 7 },
  "7b9": { sym: "7♭9", iv: [0, 4, 7, 10, 13], fifth: 7 },
  "7#9": { sym: "7♯9", iv: [0, 4, 7, 10, 15], fifth: 7 },
  "7#11": { sym: "7♯11", iv: [0, 4, 7, 10, 18], fifth: 7 },
  "7alt": { sym: "7alt", iv: [0, 4, 8, 10, 15], fifth: 8 },
  "7sus": { sym: "7sus", iv: [0, 5, 7, 10, 14], fifth: 7 },
};

const NAMES = ["C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
const chordName = (rootPc: number, q: string): string => `${NAMES[((rootPc % 12) + 12) % 12]}${Q[q]!.sym}`;

// ---------------------------------------------------------------- progressions
type Chord = { o: number; q: string; beats?: number };
type Prog = { slug: string; title: string; category: Category; level: Level; minor?: boolean; tempo: number; chords: readonly Chord[]; note: string };
const c = (o: number, q: string, beats = 4): Chord => ({ o, q, beats });

const PROGS: readonly Prog[] = [
  { slug: "ii-v-i-ext", title: "ii–V–I with extensions", category: "Jazz", level: "advanced", tempo: 96, chords: [c(2, "m9", 4), c(7, "13", 4), c(0, "maj9", 8)], note: "9th and 13th voicings; the 3rd and 7th swap places from chord to chord." },
  { slug: "ii-v-i-alt", title: "ii–V–I with altered dominant", category: "Jazz", level: "advanced", tempo: 92, chords: [c(2, "m7"), c(7, "7alt"), c(0, "maj9", 8)], note: "The V chord is tense (♯5, ♯9) and resolves into a calm 9th." },
  { slug: "turnaround-i-vi-ii-v", title: "I–vi–ii–V turnaround", category: "Jazz", level: "advanced", tempo: 112, chords: [c(0, "maj7"), c(9, "7b9"), c(2, "m9"), c(7, "13")], note: "A one-chord-per-bar turnaround that loops back to the start." },
  { slug: "iii-vi-ii-v-i", title: "iii–VI–ii–V–I cycle", category: "Jazz", level: "advanced", tempo: 104, chords: [c(4, "m7"), c(9, "7b9"), c(2, "m9"), c(7, "13"), c(0, "6/9", 8)], note: "A chain of dominants falling by fifths." },
  { slug: "tritone-sub", title: "ii–♭II7–I tritone substitution", category: "Jazz", level: "advanced", tempo: 100, chords: [c(2, "m9"), c(1, "7#11"), c(0, "maj9", 8)], note: "The V chord is replaced by the dominant a tritone away; the bass moves by step." },
  { slug: "backdoor", title: "Backdoor ii–V (iv–♭VII7–I)", category: "Jazz", level: "advanced", tempo: 88, chords: [c(5, "m9"), c(10, "13"), c(0, "maj9", 8)], note: "A smoother, borrowed way home." },
  { slug: "major-thirds-cycle", title: "Major-thirds cycle", category: "Jazz", level: "advanced", tempo: 120, chords: [c(0, "maj7", 2), c(3, "7", 2), c(8, "maj7", 2), c(11, "7", 2), c(4, "maj7", 2), c(7, "7", 2), c(0, "maj7", 4)], note: "Three tonal centres a major third apart, in the style of fast cycling changes." },
  { slug: "rhythm-changes-a", title: "Rhythm-changes A section", category: "Jazz", level: "advanced", tempo: 140, chords: [c(0, "6/9", 2), c(9, "7b9", 2), c(2, "m7", 2), c(7, "7", 2), c(4, "m7", 2), c(9, "7b9", 2), c(2, "m7", 2), c(7, "7", 2), c(0, "maj7", 2), c(0, "7", 2), c(5, "maj7", 2), c(5, "m6", 2), c(0, "6/9", 2), c(7, "7", 2), c(0, "maj7", 4)], note: "A classic eight-bar shape built from turnarounds." },
  { slug: "dominant-chain", title: "Secondary-dominant chain", category: "Jazz", level: "advanced", tempo: 96, chords: [c(4, "7b9"), c(9, "7b9"), c(2, "9"), c(7, "13"), c(0, "maj9", 8)], note: "Every chord pulls to the next one a fifth below." },
  { slug: "diminished-passing", title: "Passing diminished climb", category: "Jazz", level: "advanced", tempo: 84, chords: [c(0, "maj7", 2), c(1, "dim7", 2), c(2, "m7", 2), c(3, "dim7", 2), c(4, "m7", 2), c(7, "13", 2), c(0, "maj9", 4)], note: "Diminished chords climb by semitone between the diatonic chords." },
  { slug: "bossa-ii-v-i-vi", title: "Bossa ii–V–I–VI", category: "Jazz", level: "advanced", tempo: 126, chords: [c(2, "m9"), c(7, "13"), c(0, "maj9"), c(9, "7b9")], note: "Straight-feel turnaround; keep the top note singing." },
  { slug: "minor-ii-v-i", title: "Minor ii°–V–i", category: "Jazz", level: "advanced", minor: true, tempo: 92, chords: [c(2, "m7b5", 4), c(7, "7b9", 4), c(0, "m9", 8)], note: "The half-diminished chord leads to a ♭9 dominant, then home." },
  { slug: "minor-circle", title: "Minor circle of fifths", category: "Jazz", level: "advanced", minor: true, tempo: 100, chords: [c(0, "m7", 2), c(5, "m7", 2), c(10, "7", 2), c(3, "maj7", 2), c(8, "maj7", 2), c(2, "m7b5", 2), c(7, "7b9", 2), c(0, "m9", 2)], note: "Seven chords around the cycle of fifths in a minor key." },
  { slug: "minor-line-cliche", title: "Minor line cliché", category: "Jazz", level: "advanced", minor: true, tempo: 76, chords: [c(0, "m"), c(0, "mMaj7"), c(0, "m7"), c(0, "m6")], note: "One note walks down inside a still chord: root, major 7th, minor 7th, 6th." },
  { slug: "jazz-blues-12", title: "Jazz blues (12 bars)", category: "Blues", level: "advanced", tempo: 120, chords: [c(0, "9"), c(5, "9"), c(0, "9"), c(0, "7#9"), c(5, "9"), c(6, "dim7"), c(0, "9"), c(9, "7b9"), c(2, "m9"), c(7, "7alt"), c(0, "9"), c(7, "7#9")], note: "The 12-bar form with passing chords and a turnaround." },
  { slug: "minor-blues-12", title: "Minor blues (12 bars)", category: "Blues", level: "advanced", minor: true, tempo: 108, chords: [c(0, "m9"), c(0, "m9"), c(0, "m9"), c(0, "m9"), c(5, "m9"), c(5, "m9"), c(0, "m9"), c(0, "m9"), c(8, "9"), c(7, "7b9"), c(0, "m9"), c(7, "7#9")], note: "Minor 12-bar form with a ♭VI dominant before the turnaround." },
  { slug: "gospel-ii-v-sus", title: "Neo-soul ii–Vsus–I–IV♯11", category: "Gospel & neo-soul", level: "advanced", tempo: 82, chords: [c(2, "m9"), c(7, "7sus"), c(0, "maj9"), c(5, "maj7#11")], note: "Suspended dominant instead of a tense one: soft and floating." },
  { slug: "gospel-walkup", title: "Gospel walk-up", category: "Gospel & neo-soul", level: "advanced", tempo: 72, chords: [c(0, "maj9"), c(4, "m7"), c(5, "maj9"), c(6, "dim7"), c(7, "7sus"), c(0, "6/9", 4)], note: "Rising bass through a passing diminished chord to a suspended dominant." },
  { slug: "modal-interchange", title: "Modal interchange loop", category: "Gospel & neo-soul", level: "advanced", tempo: 78, chords: [c(0, "maj9"), c(5, "m9"), c(10, "9"), c(8, "maj7#11")], note: "Borrowing chords from the parallel minor: the iv and ♭VII colour the major key." },
  { slug: "modal-minor-11", title: "Modal vamp: m11 up a semitone", category: "Modal", level: "advanced", minor: true, tempo: 132, chords: [c(0, "m11", 8), c(1, "m11", 8)], note: "Two minor 11th chords a half-step apart. Hear the stacked fourths." },
  { slug: "modal-lydian", title: "Lydian vamp (I–II7)", category: "Modal", level: "advanced", tempo: 90, chords: [c(0, "maj7#11", 8), c(2, "7#11", 8)], note: "The raised 4th is the colour: a floating, bright mode." },
  { slug: "classical-fifths-sequence", title: "Circle-of-fifths sequence", category: "Classical", level: "intermediate", tempo: 92, chords: [c(0, "maj7", 2), c(5, "maj7", 2), c(11, "m7b5", 2), c(4, "m7", 2), c(9, "m7", 2), c(2, "m7", 2), c(7, "7", 2), c(0, "maj7", 2)], note: "The diatonic cycle of fifths in seventh chords; each bass note falls a fifth." },
  { slug: "classical-romanesca", title: "Romanesca bass", category: "Classical", level: "intermediate", minor: true, tempo: 84, chords: [c(3, "maj", 2), c(10, "maj", 2), c(0, "m", 2), c(7, "maj", 2), c(3, "maj", 2), c(10, "maj", 2), c(0, "m", 2), c(7, "7", 2), c(0, "m", 4)], note: "A famous Renaissance bass pattern, played with simple triads." },
  { slug: "classical-pachelbel", title: "Canon-style progression", category: "Classical", level: "intermediate", tempo: 76, chords: [c(0, "maj7", 2), c(7, "7", 2), c(9, "m7", 2), c(4, "m7", 2), c(5, "maj7", 2), c(0, "maj7", 2), c(5, "maj7", 2), c(7, "7", 2)], note: "The eight-chord loop used in countless pieces." },
  { slug: "classical-neapolitan", title: "Neapolitan cadence", category: "Classical", level: "advanced", minor: true, tempo: 66, chords: [c(5, "m7"), c(1, "maj7"), c(7, "7b9"), c(0, "m9", 8)], note: "The flat-II chord (Neapolitan) before the dominant gives a dark, dramatic close." },
  { slug: "classical-augmented-sixth", title: "Augmented-sixth cadence", category: "Classical", level: "advanced", minor: true, tempo: 66, chords: [c(0, "m7"), c(5, "m7"), c(8, "7#11"), c(7, "7b9"), c(0, "m9", 8)], note: "A ♭VI7 chord leans hard onto the dominant." },
  { slug: "classical-lament", title: "Lament bass", category: "Classical", level: "intermediate", minor: true, tempo: 62, chords: [c(0, "m9"), c(10, "maj7"), c(8, "maj7"), c(7, "7b9")], note: "The bass falls from the tonic to the dominant by step." },
  { slug: "classical-plagal", title: "Plagal (Amen) extension", category: "Classical", level: "intermediate", tempo: 60, chords: [c(0, "maj9", 4), c(5, "maj7", 4), c(0, "6/9", 8)], note: "IV–I. Slow and warm, let the voices overlap." },
];

// ---------------------------------------------------------------- voicing and textures
type Built = { tempo: number; bars: number; tracks: OutTrack[] };
const nm = (midi: number, startBeat: number, beats: number, vel: number, channel: number): OutNote => ({
  note: midi,
  velocity: vel,
  startTick: Math.round(startBeat * PPQ),
  endTick: Math.round((startBeat + beats) * PPQ),
  channel,
});

/** Close-position right-hand voicing: every inversion is tried and the one that moves least from
 *  the previous chord wins (the notes of a ♭9 or ♯11 chord are kept, the root and fifth are left to the left hand). */
function voice(chord: Chord, rootPc: number, prev: number[] | null): number[] {
  const q = Q[chord.q]!;
  const pcs = q.iv.filter((i) => i % 12 !== 0 && i % 12 !== q.fifth % 12).map((i) => (rootPc + chord.o + i) % 12);
  const unique = [...new Set(pcs.length ? pcs : [(rootPc + chord.o + 4) % 12])];
  const target = prev ? prev.reduce((s, n) => s + n, 0) / prev.length : 68;
  let best: number[] = [];
  let bestCost = Infinity;
  for (let r = 0; r < unique.length; r++) {
    const order = [...unique.slice(r), ...unique.slice(0, r)];
    for (let lowest = 57; lowest < 57 + 12; lowest++) {
      if (lowest % 12 !== order[0]) continue;
      const notes = [lowest];
      for (const pc of order.slice(1)) {
        let n = notes[notes.length - 1]! + 1;
        while (n % 12 !== pc) n++;
        notes.push(n);
      }
      const top = notes[notes.length - 1]!;
      if (top > 86) continue;
      const cost = Math.abs(notes.reduce((s, n) => s + n, 0) / notes.length - target) + (top - notes[0]!) * 0.2;
      if (cost < bestCost) {
        bestCost = cost;
        best = notes;
      }
    }
  }
  return best;
}

function buildProgression(p: Prog, rootPc: number, texture: Texture, tempoOverride?: number): Built {
  const total = p.chords.reduce((s, x) => s + (x.beats ?? 4), 0);
  const passes = Math.max(1, Math.ceil(32 / total));
  const lh: OutNote[] = [];
  const rh: OutNote[] = [];
  let beat = 0;
  let prev: number[] | null = null;
  for (let pass = 0; pass < passes; pass++) {
    for (const ch of p.chords) {
      const len = ch.beats ?? 4;
      const q = Q[ch.q]!;
      const bass = 36 + ((rootPc + ch.o) % 12);
      const top = voice(ch, rootPc, prev);
      prev = top;
      if (texture === "block") {
        lh.push(nm(bass, beat, len * 0.97, 78, 0), nm(bass + q.fifth, beat, len * 0.97, 66, 0));
        for (const n of top) rh.push(nm(n, beat, len * 0.97, 74, 1));
      } else if (texture === "comp") {
        lh.push(nm(bass, beat, Math.min(len, 2) * 0.9, 80, 0));
        if (len > 2) lh.push(nm(bass + q.fifth, beat + 2, Math.min(len - 2, 2) * 0.9, 68, 0));
        for (let bar = 0; bar * 4 < len; bar++) {
          for (const [at, dur] of [[0, 1.5], [2.5, 1.2]] as const) {
            if (bar * 4 + at < len) for (const n of top) rh.push(nm(n, beat + bar * 4 + at, dur, at === 0 ? 76 : 68, 1));
          }
        }
      } else {
        lh.push(nm(bass, beat, len * 0.97, 76, 0));
        const cycle = [...top, ...top.slice(1, -1).reverse()];
        for (let i = 0; i < len * 2; i++) rh.push(nm(cycle[i % cycle.length]!, beat + i * 0.5, 0.48, i % 2 === 0 ? 74 : 64, 1));
      }
      beat += len;
    }
  }
  return { tempo: tempoOverride ?? p.tempo, bars: Math.ceil(beat / 4), tracks: [{ name: "Left hand", notes: lh }, { name: "Right hand", notes: rh }] };
}

// ---------------------------------------------------------------- etudes
const SCALES: readonly { slug: string; name: string; iv: readonly number[]; level: Level }[] = [
  { slug: "major", name: "Major", iv: [0, 2, 4, 5, 7, 9, 11], level: "intermediate" },
  { slug: "natural-minor", name: "Natural minor", iv: [0, 2, 3, 5, 7, 8, 10], level: "intermediate" },
  { slug: "harmonic-minor", name: "Harmonic minor", iv: [0, 2, 3, 5, 7, 8, 11], level: "advanced" },
  { slug: "melodic-minor", name: "Melodic minor", iv: [0, 2, 3, 5, 7, 9, 11], level: "advanced" },
  { slug: "dorian", name: "Dorian", iv: [0, 2, 3, 5, 7, 9, 10], level: "intermediate" },
  { slug: "phrygian", name: "Phrygian", iv: [0, 1, 3, 5, 7, 8, 10], level: "advanced" },
  { slug: "lydian", name: "Lydian", iv: [0, 2, 4, 6, 7, 9, 11], level: "intermediate" },
  { slug: "mixolydian", name: "Mixolydian", iv: [0, 2, 4, 5, 7, 9, 10], level: "intermediate" },
  { slug: "locrian", name: "Locrian", iv: [0, 1, 3, 5, 6, 8, 10], level: "advanced" },
  { slug: "lydian-dominant", name: "Lydian dominant", iv: [0, 2, 4, 6, 7, 9, 10], level: "advanced" },
  { slug: "altered", name: "Altered (super-Locrian)", iv: [0, 1, 3, 4, 6, 8, 10], level: "advanced" },
  { slug: "whole-tone", name: "Whole tone", iv: [0, 2, 4, 6, 8, 10], level: "advanced" },
  { slug: "octatonic", name: "Octatonic (whole–half)", iv: [0, 2, 3, 5, 6, 8, 9, 11], level: "advanced" },
  { slug: "bebop-dominant", name: "Bebop dominant", iv: [0, 2, 4, 5, 7, 9, 10, 11], level: "advanced" },
];
const ARPS = ["maj7", "m7", "7", "m7b5", "dim7", "mMaj7", "maj9", "m9", "13", "7alt"] as const;

const scaleNotes = (iv: readonly number[], root: number, octaves: number): number[] => {
  const out: number[] = [];
  for (let i = 0; i <= iv.length * octaves; i++) out.push(root + iv[i % iv.length]! + 12 * Math.floor(i / iv.length));
  return out;
};
const upDown = <T>(xs: readonly T[]): T[] => [...xs, ...xs.slice(0, -1).reverse()];

function buildScaleEtude(slug: string, rootPc: number): Built {
  const s = SCALES.find((x) => x.slug === slug)!;
  const seq = upDown(scaleNotes(s.iv, 60 + rootPc - (rootPc > 6 ? 12 : 0), 2));
  const rh = seq.map((n, i) => nm(n, i * 0.5, 0.48, i % 4 === 0 ? 84 : 70, 1));
  const beats = seq.length * 0.5;
  const root = 36 + rootPc;
  const lh: OutNote[] = [];
  for (let b = 0; b < beats; b += 4) lh.push(nm(root, b, Math.min(4, beats - b) * 0.95, 70, 0));
  return { tempo: 84, bars: Math.ceil(beats / 4), tracks: [{ name: "Left hand", notes: lh }, { name: "Right hand", notes: rh }] };
}

function buildThirdsEtude(slug: string, rootPc: number): Built {
  const s = SCALES.find((x) => x.slug === slug)!;
  const base = 55 + rootPc - (rootPc > 6 ? 12 : 0);
  const line = scaleNotes(s.iv, base, 2);
  const pairs = upDown(line.slice(0, line.length - 2).map((n, i) => [n, line[i + 2]!] as const));
  const rh: OutNote[] = [];
  pairs.forEach(([a, b], i) => {
    rh.push(nm(a, i, 0.95, 74, 1), nm(b, i, 0.95, 74, 1));
  });
  const root = 36 + rootPc;
  const lh: OutNote[] = [];
  for (let b = 0; b < pairs.length; b += 4) lh.push(nm(root, b, Math.min(4, pairs.length - b) * 0.95, 68, 0));
  return { tempo: 72, bars: Math.ceil(pairs.length / 4), tracks: [{ name: "Left hand", notes: lh }, { name: "Right hand", notes: rh }] };
}

function buildArpeggioEtude(q: string, rootPc: number): Built {
  const iv = Q[q]!.iv;
  const start = 36 + rootPc;
  const set = new Set<number>();
  for (let o = 0; o < 3; o++) for (const i of iv) set.add(start + 12 + i + 12 * o);
  set.add(start + 12 + 36);
  const up = [...set].sort((x, y) => x - y).filter((n) => n <= 100);
  const seq = upDown(up);
  const notes = seq.map((n, i) => nm(n, i * 0.25, 0.24, i % 4 === 0 ? 82 : 66, 1));
  const beats = seq.length * 0.25;
  const lh: OutNote[] = [];
  for (let b = 0; b < beats; b += 4) lh.push(nm(start, b, Math.min(4, beats - b) * 0.95, 68, 0));
  return { tempo: 76, bars: Math.ceil(beats / 4), tracks: [{ name: "Left hand", notes: lh }, { name: "Right hand", notes }] };
}

// ---------------------------------------------------------------- the catalogue
export type Score = {
  id: string;
  title: string;
  category: Category;
  level: Level;
  keyName: string;
  keySlug: string;
  /** "major" | "minor" label for display, or "" when the key has no mode. */
  mode: string;
  tempo: number;
  summary: string;
  tags: string[];
  build: () => Built;
};

const keyTitle = (k: { name: string }, minor?: boolean) => `${k.name}${minor ? " minor" : ""}`;

function makeCatalogue(): Score[] {
  const out: Score[] = [];
  for (const p of PROGS) {
    for (const k of KEY_LIST) {
      for (const t of TEXTURES) {
        out.push({
          id: `${p.slug}-${k.slug}-${t}`,
          title: `${p.title} in ${keyTitle(k, p.minor)}`,
          category: p.category,
          level: p.level,
          keyName: k.name,
          keySlug: k.slug,
          mode: p.minor ? "minor" : "major",
          tempo: p.tempo,
          summary: `${p.note} ${TEXTURE_INFO[t].blurb}`,
          tags: [TEXTURE_INFO[t].label, p.chords.map((x) => chordName(k.pc + x.o, x.q)).filter((v, i, a) => a.indexOf(v) === i).slice(0, 4).join(" · ")],
          build: () => buildProgression(p, k.pc, t),
        });
      }
    }
  }
  for (const s of SCALES) {
    for (const k of KEY_LIST) {
      out.push({ id: `scale-${s.slug}-${k.slug}`, title: `${k.name} ${s.name} scale, two octaves`, category: "Scale etudes", level: s.level, keyName: k.name, keySlug: k.slug, mode: "", tempo: 84, summary: "Eighth notes up and down two octaves with a tonic pillar in the left hand. Slow the speed right down and aim for an even sound.", tags: ["Scale", s.name], build: () => buildScaleEtude(s.slug, k.pc) });
      out.push({ id: `thirds-${s.slug}-${k.slug}`, title: `${k.name} ${s.name} in thirds`, category: "Scale etudes", level: "advanced", keyName: k.name, keySlug: k.slug, mode: "", tempo: 72, summary: "The scale in parallel thirds, both notes together, up and down. Keep the two notes exactly together.", tags: ["Thirds", s.name], build: () => buildThirdsEtude(s.slug, k.pc) });
    }
  }
  for (const a of ARPS) {
    for (const k of KEY_LIST) {
      out.push({ id: `arp-${a.toLowerCase()}-${k.slug}`, title: `${chordName(k.pc, a)} arpeggio, three octaves`, category: "Arpeggio etudes", level: "advanced", keyName: k.name, keySlug: k.slug, mode: "", tempo: 76, summary: "Sixteenth-note arpeggio through three octaves and back. Let the thumb pass under smoothly.", tags: ["Arpeggio", Q[a]!.sym || "major"], build: () => buildArpeggioEtude(a, k.pc) });
    }
  }
  return out;
}

export const SCORES: readonly Score[] = makeCatalogue();
const BY_ID = new Map(SCORES.map((s) => [s.id, s]));
export const findScore = (id: string): Score | undefined => BY_ID.get(id);

/** The score's notes with times in seconds at `speed` (1 = written tempo), for previewing. */
export function scoreNotes(score: Score, speed = 1): { midi: number; startSeconds: number; durationSeconds: number }[] {
  const b = score.build();
  const spt = 60 / (b.tempo * Math.max(0.1, speed) * PPQ);
  return b.tracks.flatMap((t) => t.notes.map((n) => ({ midi: n.note, startSeconds: n.startTick * spt, durationSeconds: (n.endTick - n.startTick) * spt })));
}

export function scoreBars(score: Score): number {
  return score.build().bars;
}

/** The score as a Standard MIDI File (format 1, two tracks: left hand, right hand). */
export function scoreToMidi(score: Score): Uint8Array {
  const b = score.build();
  return writeMidi({
    ppq: PPQ,
    tempoChanges: [{ tick: 0, bpm: b.tempo }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
    tracks: b.tracks.filter((t) => t.notes.length > 0),
  });
}

export const scoreFileName = (score: Score): string => `${score.id}.mid`;
