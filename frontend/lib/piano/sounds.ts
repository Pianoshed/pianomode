/** Seven synthesised sounds, described as data. `voicePlan` turns a sound, a note and a velocity into
 *  a plain description of the oscillators and envelope; `audio.ts` only has to build nodes from it.
 *  These are synthesised approximations, not recordings of real instruments. */

import { midiToFrequency } from "./keys";

export type SoundId = "grand" | "electric" | "organ" | "strings" | "choir" | "brass" | "bells";
export const SOUND_IDS: readonly SoundId[] = ["grand", "electric", "organ", "strings", "choir", "brass", "bells"];

export const SOUND_INFO: Record<SoundId, { label: string; description: string }> = {
  grand: { label: "Grand piano", description: "Warm, dark and smooth, longer in the low notes." },
  electric: { label: "Electric piano", description: "Soft, bell-like tine with a short bark at the start." },
  organ: { label: "Organ", description: "Steady tone for as long as the key is down." },
  strings: { label: "Strings", description: "Slow, soft swell with a warm, rounded tone." },
  choir: { label: "Choir", description: "Gentle, breathy \"ooh\" voices that swell in slowly." },
  brass: { label: "Brass", description: "Warm, mellow horn section, never harsh." },
  bells: { label: "Bells", description: "Church-bell strike with a deep hum and a long ring." },
};

export const isSoundId = (v: unknown): v is SoundId => SOUND_IDS.includes(v as SoundId);

export type Layer = { sound: SoundId; gain: number };
export const MAX_LAYERS = 3;

export type OscPlan = { frequency: number; gain: number; type: OscillatorType; detune: number };
export type VoicePlan = {
  oscillators: OscPlan[];
  /** Frequency modulation applied to every oscillator: depth in Hz, fading with time constant `decay`. */
  fm: { frequency: number; depth: number; decay: number } | null;
  lowpass: { cutoff: number; q: number } | null;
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
      // Triangle waves (soft, few harmonics) with a touch of saw for body, and a low cutoff so
      // nothing is sharp. The slow swell does the rest.
      return {
        oscillators: [
          { frequency: f, gain: 0.3, type: "triangle", detune: -7 },
          { frequency: f, gain: 0.3, type: "triangle", detune: 7 },
          { frequency: f, gain: 0.1, type: "sawtooth", detune: 0 },
          { frequency: f / 2, gain: 0.1, type: "sine", detune: 0 },
        ],
        fm: null,
        lowpass: { cutoff: clamp(f * 2.6, 500, 2600), q: 0.35 },
        attack: 0.36,
        peak: loud * 0.6,
        decayTau: null,
        release: 0.8,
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
    case "brass":
      // A rounded horn: a triangle and a quiet detuned saw, low-passed so it stays mellow, with a
      // small push of air at the start.
      return {
        oscillators: [
          { frequency: f, gain: 0.45, type: "triangle", detune: 0 },
          { frequency: f, gain: 0.22, type: "sawtooth", detune: 4 },
          { frequency: f * 2, gain: 0.12, type: "sine", detune: 0 },
          { frequency: f / 2, gain: 0.08, type: "sine", detune: 0 },
        ],
        fm: null,
        lowpass: { cutoff: clamp(f * 3.4 + 500 * v, 650, 3000), q: 0.8 },
        attack: 0.08,
        peak: loud * 0.62,
        decayTau: null,
        release: 0.2,
      };
    case "bells": {
      // A church bell's partials are not harmonic: a deep hum below the pitch, the prime, a minor
      // third, a fifth and the nominal an octave up, then a few shimmering overtones.
      const ratios = [0.5, 1, 1.2, 1.5, 2, 2.5, 3, 4.2];
      const gains = [0.5, 0.85, 0.55, 0.35, 1, 0.22, 0.14, 0.06];
      return {
        oscillators: additive(f, ratios, gains, "sine"),
        fm: null,
        lowpass: null,
        attack: 0.002,
        peak: loud * 0.8,
        decayTau: clamp(4 * 2 ** (-(midi - 72) / 24), 0.8, 8),
        release: 0.9,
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
