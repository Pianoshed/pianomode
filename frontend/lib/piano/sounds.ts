/** Ten synthesised sounds, described as data. `voicePlan` turns a sound, a note and a velocity into
 *  a plain description of the oscillators and envelope; `audio.ts` only has to build nodes from it.
 *  These are synthesised approximations, not recordings of real instruments. */

import { midiToFrequency } from "./keys";

export type SoundId = "grand" | "rhodes" | "electric" | "organ" | "strings" | "choir" | "brass" | "marimba" | "vibes" | "bells";
export const SOUND_IDS: readonly SoundId[] = ["grand", "rhodes", "electric", "organ", "strings", "choir", "brass", "marimba", "vibes", "bells"];

export const SOUND_INFO: Record<SoundId, { label: string; description: string }> = {
  grand: { label: "Grand piano", description: "Warm, dark and smooth, longer in the low notes." },
  rhodes: { label: "Rhodes", description: "Dark, lush electric piano with a soft chorus and a rounded bark." },
  electric: { label: "Electric piano", description: "Brighter, bell-like tine with a short bark at the start." },
  organ: { label: "Organ", description: "Steady tone for as long as the key is down." },
  strings: { label: "Strings", description: "Bright, expressive section with a bow swell and gentle vibrato." },
  choir: { label: "Choir", description: "Gentle, breathy \"ooh\" voices that swell in slowly." },
  brass: { label: "Brass", description: "Bright brass section with a rising bloom on each note, not harsh." },
  marimba: { label: "Marimba", description: "Warm wooden mallet bars, short and woody." },
  vibes: { label: "Vibes", description: "Vibraphone bars with a long ring and a slow motor shimmer." },
  bells: { label: "Bells", description: "Clear, tuned mallet bells, bright and musical." },
};

export const isSoundId = (v: unknown): v is SoundId => SOUND_IDS.includes(v as SoundId);

export type Layer = { sound: SoundId; gain: number };
export const MAX_LAYERS = 3;

export type OscPlan = { frequency: number; gain: number; type: OscillatorType; detune: number };
export type VoicePlan = {
  oscillators: OscPlan[];
  /** Frequency modulation applied to every oscillator: depth in Hz, fading with time constant `decay`. */
  fm: { frequency: number; depth: number; decay: number } | null;
  /** `from` and `sweep`, when given, start the filter at `from` Hz and open it to `cutoff` over `sweep` seconds (a brass bloom). */
  lowpass: { cutoff: number; q: number; from?: number; sweep?: number } | null;
  /** Pitch wobble in cents that fades in after `delay` seconds (a bowed or sung vibrato). */
  vibrato?: { rate: number; cents: number; delay: number };
  /** Loudness wobble (0-1 depth) at `rate` Hz, as the motor of a vibraphone does. */
  tremolo?: { rate: number; depth: number };
  attack: number;
  peak: number;
  /** Time constant of the fade while the key is held, or null if the sound holds steady. */
  decayTau: number | null;
  release: number;
};

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** 0-1 loudness from MIDI velocity, with a gentle curve so soft playing stays soft. */
export const velocityGain = (velocity: number): number => (clamp(velocity, 1, 127) / 127) ** 1.4;

function additive(
  base: number,
  ratios: readonly number[],
  gains: readonly number[],
  type: OscillatorType,
): OscPlan[] {
  const nyquistSafe = 18000;
  const out: OscPlan[] = [];
  ratios.forEach((r, i) => {
    const frequency = base * r;
    if (frequency < nyquistSafe) out.push({ frequency, gain: gains[i] ?? 0, type, detune: 0 });
  });
  return out;
}

export function voicePlan(sound: SoundId, midi: number, velocity: number, a4 = 440): VoicePlan {
  const f = midiToFrequency(midi, a4);
  const v = velocityGain(velocity);
  const register = (midi - 60) / 12; // octaves above middle C
  const loud = 0.3 * v;

  switch (sound) {
    case "grand": {
      // Harder playing is brighter, but the whole tone is kept dark and smooth: the upper partials
      // fall away quickly and a low-pass rounds off what is left. A little inharmonicity
      // (stretched partials) grows with pitch, as in a real string.
      const bright = 0.22 + 0.5 * (velocity / 127);
      const b = 0.0002 * 2 ** register;
      // Normalised so the fundamental is exactly the note's pitch; only the upper partials stretch.
      const ratios = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => n * Math.sqrt((1 + b * n * n) / (1 + b)));
      const base = [1, 0.5, 0.28, 0.14, 0.08, 0.045, 0.025, 0.015];
      const gains = base.map((g, i) => g * bright ** i);
      return {
        oscillators: additive(f, ratios, gains, "sine"),
        fm: null,
        lowpass: { cutoff: clamp(f * 4 + 700 * v, 900, 4200), q: 0.4 },
        attack: 0.008,
        peak: loud,
        decayTau: clamp(2.8 * 2 ** (-register / 1.6), 0.4, 6.5),
        release: 0.3,
      };
    }
    case "electric":
      return {
        oscillators: [
          { frequency: f, gain: 0.85, type: "sine", detune: 0 },
          { frequency: f * 2, gain: 0.12, type: "sine", detune: 0 },
        ],
        fm: { frequency: f * 14, depth: f * 0.9 * (0.35 + 0.65 * v), decay: 0.32 },
        lowpass: null,
        attack: 0.006,
        peak: loud * 1.1,
        decayTau: clamp(1.9 * 2 ** (-register / 1.8), 0.3, 4),
        release: 0.18,
      };
    case "organ":
      return {
        oscillators: additive(
          f,
          [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8],
          [0.5, 0.8, 0.4, 0.6, 0.3, 0.3, 0.14, 0.1, 0.08],
          "sine",
        ),
        fm: null,
        lowpass: { cutoff: 7000, q: 0.5 },
        attack: 0.014,
        peak: loud * 0.7,
        decayTau: null,
        release: 0.07,
      };
    case "strings":
      // A bowed section: two detuned saws give the bite, triangles the body, and the filter opens
      // with how hard (and how high) the note is played, so it is bright and can be pushed. The bow
      // swell is quick enough to be expressive, and a vibrato fades in once the note has bloomed.
      return {
        oscillators: [
          { frequency: f, gain: 0.26, type: "sawtooth", detune: -9 },
          { frequency: f, gain: 0.26, type: "sawtooth", detune: 9 },
          { frequency: f, gain: 0.22, type: "triangle", detune: 0 },
          { frequency: f * 2, gain: 0.07, type: "sine", detune: 3 },
          { frequency: f / 2, gain: 0.06, type: "sine", detune: 0 },
        ],
        fm: null,
        lowpass: { cutoff: clamp(f * 5 + 2400 * v, 1800, 7500), q: 0.5 },
        vibrato: { rate: 5.3, cents: 9 + 6 * v, delay: 0.25 },
        attack: 0.16 - 0.08 * v,
        peak: loud * 0.55,
        decayTau: null,
        release: 0.55,
      };
    case "choir":
      // Three slightly detuned voices of soft, vowel-like partials ("ooh"), plus a faint octave
      // of breath. The low-pass sits where the formants of a closed vowel would.
      return {
        oscillators: [
          ...additive(f, [1, 2, 3, 4], [0.5, 0.34, 0.17, 0.08], "sine").map((o) => ({ ...o, detune: -8 })),
          ...additive(f, [1, 2, 3, 4], [0.5, 0.34, 0.17, 0.08], "sine").map((o) => ({ ...o, detune: 8 })),
          { frequency: f, gain: 0.25, type: "triangle" as const, detune: 0 },
          { frequency: f * 2, gain: 0.05, type: "sine" as const, detune: 0 },
        ],
        fm: null,
        lowpass: { cutoff: clamp(f * 3.2, 700, 2400), q: 0.9 },
        attack: 0.5,
        peak: loud * 0.6,
        decayTau: null,
        release: 1,
      };
    case "brass": {
      // Brass is a saw-rich buzz whose brightness blooms as the player pushes air: the filter starts
      // closed and opens quickly, which is the "brassy" feel, while the cutoff stays moderate so it
      // is full and bold rather than piercing.
      const open = clamp(f * 5 + 1300 * v, 1500, 5200);
      return {
        oscillators: [
          { frequency: f, gain: 0.34, type: "sawtooth", detune: -5 },
          { frequency: f, gain: 0.34, type: "sawtooth", detune: 5 },
          { frequency: f, gain: 0.22, type: "triangle", detune: 0 },
          { frequency: f * 2, gain: 0.1, type: "sine", detune: 0 },
        ],
        fm: null,
        lowpass: { cutoff: open, q: 1.1, from: open * 0.3, sweep: 0.1 },
        vibrato: { rate: 5, cents: 4, delay: 0.35 },
        attack: 0.045,
        peak: loud * 0.5,
        decayTau: null,
        release: 0.16,
      };
    }
    case "rhodes": {
      // The dark, lush Rhodes: a soft sine tine with a rounded, low-index FM bark that dies away
      // quickly, a detuned copy for chorus width and a low octave for body. The low-pass keeps it
      // dark, and the long tail and slow shimmer set it apart from the grand piano's stretched
      // partials and from the brighter "Electric piano".
      return {
        oscillators: [
          { frequency: f, gain: 0.8, type: "sine", detune: -4 },
          { frequency: f, gain: 0.5, type: "sine", detune: 6 },
          { frequency: f * 2, gain: 0.12 + 0.1 * v, type: "sine", detune: 0 },
          { frequency: f / 2, gain: 0.14, type: "sine", detune: 0 },
        ],
        fm: { frequency: f, depth: f * (0.18 + 0.5 * v), decay: 0.45 },
        lowpass: { cutoff: clamp(f * 3 + 500 * v, 700, 2800), q: 0.5 },
        vibrato: { rate: 4.4, cents: 3, delay: 0.2 },
        attack: 0.01,
        peak: loud * 1.15,
        decayTau: clamp(2.6 * 2 ** (-register / 1.8), 0.5, 5),
        release: 0.35,
      };
    }
    case "marimba": {
      // A struck wooden bar is tuned so its first overtone sits two octaves up and the next about
      // three octaves and a third: a clean, hollow, woody ring that dies away fast.
      return {
        oscillators: additive(f, [1, 4, 9.9], [1, 0.38 * (0.5 + v), 0.1 * v], "sine"),
        fm: null,
        lowpass: { cutoff: clamp(f * 9, 1500, 9000), q: 0.3 },
        attack: 0.002,
        peak: loud * 1.1,
        decayTau: clamp(0.85 * 2 ** (-register / 1.4), 0.12, 1.6),
        release: 0.1,
      };
    }
    case "vibes": {
      // Metal bars with the same 1 : 4 : 10 tuning but a long ring, plus the slow motor tremolo that
      // makes a vibraphone shimmer.
      return {
        oscillators: additive(f, [1, 4, 10.1, 2], [1, 0.2 + 0.15 * v, 0.05, 0.08], "sine"),
        fm: null,
        lowpass: null,
        tremolo: { rate: 5.2, depth: 0.32 },
        attack: 0.003,
        peak: loud * 1.0,
        decayTau: clamp(3.2 * 2 ** (-register / 1.8), 0.7, 5.5),
        release: 0.45,
      };
    }
    case "bells": {
      // Tuned mallet bells (glockenspiel-like): a clear prime and an octave, with the inharmonic
      // free-bar overtones kept quiet so it sounds like a bright, musical chime and not a clanging
      // church bell. There is no hum below the pitch.
      const ratios = [1, 2, 2.76, 5.4, 8.93];
      const gains = [1, 0.35, 0.3 * (0.4 + v), 0.1 * v, 0.03 * v];
      return {
        oscillators: additive(f, ratios, gains, "sine"),
        fm: null,
        lowpass: null,
        attack: 0.002,
        peak: loud * 0.85,
        decayTau: clamp(1.5 * 2 ** (-(midi - 72) / 24), 0.35, 3.2),
        release: 0.35,
      };
    }
  }
}

/** Plans for every active layer. Layer gains are shared out so stacking sounds adds fullness, not
 *  volume (the total never exceeds one layer's worth of headroom times 1.3). */
export function planLayers(layers: readonly Layer[], midi: number, velocity: number, a4 = 440): VoicePlan[] {
  const active = layers.filter((l) => l.gain > 0);
  const total = active.reduce((s, l) => s + l.gain, 0);
  const norm = total > 1 ? 1 / total : 1;
  return active.map((l) => {
    const plan = voicePlan(l.sound, midi, velocity, a4);
    const sum = plan.oscillators.reduce((s, o) => s + o.gain, 0) || 1;
    const scale = (l.gain * norm) / sum;
    // Partials under 1.5% of the note's total are inaudible under the others; each one dropped is an
    // oscillator and a gain node the browser does not have to run.
    const audible = plan.oscillators.filter((o) => o.gain / sum >= 0.015);
    const keptSum = audible.reduce((s, o) => s + o.gain, 0) || 1;
    const fix = sum / keptSum;
    return {
      ...plan,
      oscillators: audible.map((o) => ({ ...o, gain: o.gain * scale * fix })),
      peak: plan.peak * 1.5,
    };
  });
}
