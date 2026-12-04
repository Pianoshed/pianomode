/** Web Audio playback. The browser only allows sound after a user gesture, so nothing is created
 *  until `resume()` is called from a click, key press or touch. All the sound design is in
 *  `sounds.ts`; this file builds nodes from a plan and manages the pedal and voice limits. */

import { type Layer, type VoicePlan, planLayers } from "./sounds";

const MAX_VOICES = 192;
/** How far ahead (seconds) `scheduleAt` builds notes. Looping examples and vamps hold thousands of
 *  notes; building them all at once blew past MAX_VOICES and silenced the ones about to play. */
const LOOKAHEAD = 1.5;
/** Shorter ticks build fewer notes each time, so the page never freezes for a burst of them. */
const PUMP_MS = 80;
/** Oscillators are what cost CPU, not notes: a choir note is ten of them, a bell eight. Capping the
 *  total keeps big chords and layered sounds from overloading the audio thread (crackle, lag). */
const MAX_OSCILLATORS = 400;
/** A decaying note is silent (-80 dB) after this many time constants; it is stopped then even if
 *  the key is still held, instead of burning CPU on a note nobody can hear. */
const SILENT_AFTER_TAU = 9;

class Voice {
  private readonly oscillators: OscillatorNode[] = [];
  private readonly releaseGain: GainNode;
  private ended = false;
  /** True once a release is scheduled and has begun, so the note is only a fading tail. */
  releasedAt = Infinity;
  readonly midi: number;
  readonly when: number; // audio-clock second the note starts sounding
  /** How long this sound takes to die away once released. */
  get releaseSeconds(): number {
    return this.plan.release;
  }
  /** How many oscillators this note costs. */
  get cost(): number {
    return this.oscillators.length;
  }

  constructor(
    private readonly ctx: AudioContext,
    destination: AudioNode,
    private readonly plan: VoicePlan,
    midi: number,
    when: number,
    private readonly onEnded: (v: Voice) => void,
  ) {
    this.midi = midi;
    this.when = when;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(plan.peak, when + plan.attack);
    if (plan.decayTau !== null) env.gain.setTargetAtTime(0, when + plan.attack, plan.decayTau);
    // The release lives on its own gain node, in series, so a note can be released at a time that
    // is already scheduled without having to know what the envelope's value will be then.
    this.releaseGain = ctx.createGain();
    let tail: AudioNode = env;
    let tremLfo: OscillatorNode | null = null;
    if (plan.tremolo) {
      // Loudness wobble: the node's gain swings between 1 - depth and 1 around its base value.
      const trem = ctx.createGain();
      trem.gain.value = 1 - plan.tremolo.depth / 2;
      tremLfo = ctx.createOscillator();
      tremLfo.frequency.value = plan.tremolo.rate;
      const swing = ctx.createGain();
      swing.gain.value = plan.tremolo.depth / 2;
      tremLfo.connect(swing).connect(trem.gain);
      env.connect(trem);
      tail = trem;
    }
    tail.connect(this.releaseGain).connect(destination);

    let entry: AudioNode = env;
    if (plan.lowpass) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = plan.lowpass.q;
      if (plan.lowpass.from !== undefined && plan.lowpass.sweep) {
        filter.frequency.setValueAtTime(plan.lowpass.from, when);
        filter.frequency.linearRampToValueAtTime(plan.lowpass.cutoff, when + plan.lowpass.sweep);
      } else filter.frequency.value = plan.lowpass.cutoff;
      filter.connect(env);
      entry = filter;
    }
    // One modulator serves every oscillator of the note (they all get the same signal), so a
    // frequency-modulated note costs one extra oscillator, not one per partial.
    let fmDepth: GainNode | null = null;
    if (plan.fm) {
      const mod = ctx.createOscillator();
      mod.frequency.value = plan.fm.frequency;
      fmDepth = ctx.createGain();
      fmDepth.gain.setValueAtTime(plan.fm.depth, when);
      fmDepth.gain.setTargetAtTime(0, when, plan.fm.decay);
      mod.connect(fmDepth);
      mod.start(when);
      this.oscillators.push(mod);
    }
    let vibLfo: OscillatorNode | null = null;
    let vibDepth: GainNode | null = null;
    if (plan.vibrato) {
      vibLfo = ctx.createOscillator();
      vibLfo.frequency.value = plan.vibrato.rate;
      vibDepth = ctx.createGain();
      vibDepth.gain.setValueAtTime(0, when);
      vibDepth.gain.setValueAtTime(0, when + plan.vibrato.delay);
      vibDepth.gain.linearRampToValueAtTime(plan.vibrato.cents, when + plan.vibrato.delay + 0.45);
      vibLfo.connect(vibDepth);
    }
    for (const o of plan.oscillators) {
      const osc = ctx.createOscillator();
      osc.type = o.type;
      osc.frequency.value = o.frequency;
      osc.detune.value = o.detune;
      const g = ctx.createGain();
      g.gain.value = o.gain;
      osc.connect(g).connect(entry);
      if (vibDepth) vibDepth.connect(osc.detune);
      if (fmDepth) fmDepth.connect(osc.frequency);
      osc.start(when);
      this.oscillators.push(osc);
    }
    // The wobbles run on their own oscillators, started after the sound's own so that the first
    // oscillator (whose end disposes the voice) is always one of the sound's.
    for (const lfo of [vibLfo, tremLfo]) {
      if (!lfo) continue;
      lfo.start(when);
      this.oscillators.push(lfo);
    }
    if (plan.decayTau !== null) {
      const silent = when + plan.attack + plan.decayTau * SILENT_AFTER_TAU;
      for (const o of this.oscillators) o.stop(silent);
    }
    const first = this.oscillators[0];
    if (first) first.onended = () => this.dispose();
  }

  /** Let go at `when` (audio-clock seconds). */
  release(when: number, seconds = this.plan.release): void {
    if (this.ended) return;
    this.releasedAt = Math.min(this.releasedAt, when);
    this.releaseGain.gain.setValueAtTime(1, when);
    this.releaseGain.gain.setTargetAtTime(0, when, seconds / 4);
    const stopAt = when + seconds * 1.4 + 0.05;
    for (const o of this.oscillators) {
      try {
        o.stop(stopAt);
      } catch {
        /* already stopped */
      }
    }
  }

  private dispose(): void {
    if (this.ended) return;
    this.ended = true;
    try {
      this.releaseGain.disconnect();
    } catch {
      /* already disconnected */
    }
    this.onEnded(this);
  }

  kill(): void {
    this.release(this.ctx.currentTime, 0.04);
  }
}

export type ScheduledEvent = { notes: readonly number[]; start: number; duration: number };
export type TimedNoteSpec = { midi: number; startSeconds: number; durationSeconds: number; velocity?: number };
export type Playback = { stop: () => void; seconds: number };

export class PianoAudio {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private readonly live = new Map<number, Voice[]>(); // voices for keys that are down or pedalled
  private readonly all = new Set<Voice>();
  private readonly down = new Set<number>();
  private readonly pedalled = new Set<number>();
  private pedal = false;
  private volume = 0.8;
  private a4 = 440;

  constructor() {
    // Phones only let sound start after a finished tap, not at the moment a finger lands, so keys
    // that play on touch-down need the audio unlocked by the first tap anywhere on the page.
    this.arm();
  }

  private armed = false;
  private arm(): void {
    if (this.armed || typeof window === "undefined") return;
    this.armed = true;
    const events = ["pointerup", "touchend", "click", "keydown"] as const;
    const unlock = () => {
      void this.resume().then((ok) => {
        if (!ok) return;
        for (const e of events) window.removeEventListener(e, unlock, true);
        this.armed = false;
      });
    };
    for (const e of events) window.addEventListener(e, unlock, true);
  }

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === "running";
  }

  /** The audio context once `resume()` has run, so other sounds (the metronome) can share its
   *  clock with the piano and stay in step with it. */
  get context(): AudioContext | null {
    return this.ctx;
  }

  /** Call from a user gesture. Returns false if this browser has no Web Audio. */
  async resume(): Promise<boolean> {
    if (typeof window === "undefined" || typeof window.AudioContext === "undefined") return false;
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: "interactive" });
      const comp = this.ctx.createDynamicsCompressor(); // protects the ears when many notes stack
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      this.out = this.ctx.createGain();
      this.out.gain.value = this.volume;
      this.out.connect(comp).connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      // A browser that has not had a tap yet leaves this promise waiting for ever, so do not wait
      // on it: carry on, and let the first finished tap (see `arm`) start the sound.
      const pending = this.ctx.resume().catch(() => undefined);
      await Promise.race([pending, new Promise((r) => setTimeout(r, 150))]);
    }
    if (this.ctx.state !== "running") {
      this.arm();
      return false;
    }
    return true;
  }

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.out && this.ctx) this.out.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
  }

  setTuning(a4: number): void {
    this.a4 = a4;
  }

  private start(midi: number, velocity: number, layers: readonly Layer[], when: number): Voice[] {
    const ctx = this.ctx;
    const out = this.out;
    // Nothing is built while the browser is still blocking sound, so touches before the first tap
    // do not pile up silent notes (or fill the console with "not allowed to start" warnings).
    if (!ctx || !out || ctx.state !== "running") return [];
    const voices = planLayers(layers, midi, velocity, this.a4).map(
      (plan) => new Voice(ctx, out, plan, midi, when, (v) => this.forget(v)),
    );
    for (const v of voices) this.all.add(v);
    // Over the limit: let go of the oldest note that is already sounding. A note that has not
    // started yet is never the victim, or a long loop would silence the very notes about to play.
    const overBudget = (): boolean => {
      if (this.all.size > MAX_VOICES) return true;
      // Only notes sounding now count: ones scheduled a moment ahead are idle until their time and
      // must not push a note that is meant to ring out of the budget.
      let total = 0;
      for (const v of this.all) if (v.when <= ctx.currentTime + 0.01) total += v.cost;
      return total > MAX_OSCILLATORS;
    };
    while (overBudget()) {
      // Fading tails go first (nobody hears them go); a note still being held is the last resort,
      // so fast passages keep every note that is meant to sound.
      let victim: Voice | undefined;
      for (const v of this.all) {
        if (v.releasedAt <= ctx.currentTime && v.when <= ctx.currentTime + 0.01) {
          victim = v;
          break;
        }
      }
      if (!victim) {
        for (const v of this.all) {
          if (v.when <= ctx.currentTime + 0.01) {
            victim = v;
            break;
          }
        }
      }
      if (!victim) break;
      victim.kill();
      this.all.delete(victim);
    }
    return voices;
  }

  private forget(v: Voice): void {
    this.all.delete(v);
    const list = this.live.get(v.midi);
    if (list) {
      const rest = list.filter((x) => x !== v);
      if (rest.length) this.live.set(v.midi, rest);
      else this.live.delete(v.midi);
    }
  }

  noteOn(midi: number, velocity: number, layers: readonly Layer[]): void {
    if (!this.ctx) return;
    // Striking a key again damps the previous note on that key first, as a real piano does.
    for (const old of this.live.get(midi) ?? []) old.release(this.ctx.currentTime, 0.08);
    this.pedalled.delete(midi);
    this.down.add(midi);
    this.live.set(midi, this.start(midi, velocity, layers, this.ctx.currentTime));
  }

  noteOff(midi: number): void {
    this.down.delete(midi);
    if (this.pedal) {
      this.pedalled.add(midi);
      return;
    }
    this.releaseLive(midi);
  }

  private releaseLive(midi: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    for (const v of this.live.get(midi) ?? []) v.release(ctx.currentTime);
    this.live.delete(midi);
  }

  setSustain(on: boolean): void {
    this.pedal = on;
    if (on) return;
    for (const midi of this.pedalled) if (!this.down.has(midi)) this.releaseLive(midi);
    this.pedalled.clear();
  }

  /** Stop everything now (for the panic button, leaving the page, or switching sounds). */
  allNotesOff(): void {
    for (const v of [...this.all]) v.kill();
    this.live.clear();
    this.down.clear();
    this.pedalled.clear();
  }

  /** Play notes at exact seconds after `origin` (an audio-clock time), so they line up with other
   *  scheduled sounds such as the metronome. The notes are built a couple of seconds ahead of the
   *  clock, not all at once, so a long or looping example sounds from its first note to its last. */
  scheduleAt(origin: number, notes: readonly TimedNoteSpec[], layers: readonly Layer[], velocity = 84): Playback {
    const ctx = this.ctx;
    if (!ctx) return { stop: () => undefined, seconds: 0 };
    const sorted = [...notes].sort((x, y) => x.startSeconds - y.startSeconds);
    const voices: Voice[] = [];
    let end = 0;
    for (const n of sorted) end = Math.max(end, origin + n.startSeconds + n.durationSeconds * 0.96);
    let next = 0;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pump = () => {
      timer = undefined;
      if (stopped) return;
      const horizon = ctx.currentTime + LOOKAHEAD - origin;
      for (;;) {
        const n = sorted[next];
        if (!n || n.startSeconds > horizon) break;
        next++;
        const on = Math.max(ctx.currentTime, origin + n.startSeconds);
        const off = on + n.durationSeconds * 0.96;
        // A short note is damped quickly, as a pianist's staccato is. Without this every stab
        // keeps ringing for the full release after its key is up, and a groove turns to mush.
        const damp = Math.min(0.2, Math.max(0.06, n.durationSeconds * 0.5));
        for (const v of this.start(n.midi, n.velocity ?? velocity, layers, on)) {
          v.release(off, v.releaseSeconds <= 0.35 ? Math.min(v.releaseSeconds, damp) : v.releaseSeconds);
          voices.push(v);
        }
      }
      if (next < sorted.length) timer = setTimeout(pump, PUMP_MS);
    };
    pump();
    return {
      stop: () => {
        stopped = true;
        if (timer !== undefined) clearTimeout(timer);
        voices.forEach((v) => v.kill());
      },
      seconds: end - ctx.currentTime,
    };
  }

  /** Play notes at beat positions. `tempo` is beats per minute. Returns a handle to cut it short.
   *  This goes through `scheduleAt`, so a fast progression is built a moment at a time, as the clock
   *  reaches it, instead of every note being created up front and fighting for the voice limit. */
  schedule(events: readonly ScheduledEvent[], tempo: number, layers: readonly Layer[], velocity = 84): Playback {
    const ctx = this.ctx;
    if (!ctx) return { stop: () => undefined, seconds: 0 };
    const spb = 60 / Math.min(400, Math.max(5, tempo)); // slow practice speeds go well below 20
    const specs: TimedNoteSpec[] = events.flatMap((e) =>
      e.notes.map((midi) => ({ midi, startSeconds: e.start * spb, durationSeconds: e.duration * spb })),
    );
    return this.scheduleAt(ctx.currentTime + 0.06, specs, layers, velocity);
  }
}
