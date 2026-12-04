"use client";

import { Check, Hand, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExampleRoll } from "@/components/lessons/ExampleRoll";
import { MeterStrip } from "@/components/movements/MeterStrip";
import { PianoKeyboard } from "@/components/piano/PianoKeyboard";
import { prettyNote } from "@/components/piano/shared";
import { buttonStyles } from "@/components/ui/button";
import type { Example } from "@/lib/lessons/api";
import { barOfItem, centreOfItem, eventsFor, exampleBeats, exampleRun, hasRoll, itemAtBeat, meterOf, overlayAtBeat, overlayForItem } from "@/lib/lessons/lesson";
import { countInPulseAt, pulsesOf } from "@/lib/movements/count";
import { feelOf, feltTempoText, positionAt } from "@/lib/movements/meter";
import { type SoundStyle, beatSeconds } from "@/lib/movements/playback";
import { ClickScheduler, createClicker } from "@/lib/practice/metronome";
import { PianoAudio, type Playback } from "@/lib/piano/audio";
import { keyFor } from "@/lib/piano/keys";
import { EMPTY_HELD, type Held, type Source, heldNotes, isHeld, press, release } from "@/lib/piano/heldNotes";
import type { MidiMessage } from "@/lib/piano/midiInput";
import { DEFAULT_PREFS, type Prefs, loadPrefs } from "@/lib/piano/prefs";
import { feedbackText, judgeItem } from "@/lib/lessons/playAlong";
import { useLessonMidi } from "./LessonMidi";

/** One lesson example: the keyboard shows the selected item, items can be clicked and heard one
 *  by one, and Play runs the whole example while the keyboard follows along. Everything shown
 *  (notes, numerals, timing) was built by the theory engine. */
export function ExamplePlayer({ example }: { example: Example }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [mine, setMine] = useState(false); // "Play it yourself": the learner plays, the screen judges
  const [held, setHeld] = useState<Held>(EMPTY_HELD);
  const [done, setDone] = useState<number[]>([]);
  const midi = useLessonMidi();
  const heldRef = useRef<Held>(EMPTY_HELD);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const achieved = useRef(false); // the current item was played right and is waiting to be let go
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<PianoAudio | null>(null);
  const [fitW, setFitW] = useState<number | null>(null); // the key width in use (fitted on a phone)
  const run = useRef<{ pb: Playback; startedAt: number; raf: number; sched?: ClickScheduler } | null>(null);

  // ---- examples in a time signature: metronome, count-in, repeat and the meter's own accompaniment
  const meter = meterOf(example);
  const feel = useMemo(() => (meter ? feelOf(meter) : null), [meter]);
  const [tempo, setTempo] = useState(example.tempo);
  const [metronome, setMetronome] = useState(true);
  const [countIn, setCountIn] = useState(true);
  const [loop, setLoop] = useState(meter?.loop ?? false);
  const [sound, setSound] = useState<SoundStyle>((example.comping?.length ?? 0) > 0 ? "feel" : "block");
  const [pos, setPos] = useState<{ bar: number; pulse: number } | null>(null);
  const [grooveBeat, setGrooveBeat] = useState<number | null>(null); // where the groove is, in beats, while it plays
  const lastBeat = useRef(-1);
  const lastPos = useRef("");
  const liveRef = useRef({ tempo, metronome, countIn, loop, sound, layers: prefs.layers });
  liveRef.current = { tempo, metronome, countIn, loop, sound, layers: prefs.layers };
  const audio = useCallback(() => (audioRef.current ??= new PianoAudio()), []);

  useEffect(() => setPrefs(loadPrefs(window.localStorage)), []);

  const stopSound = useCallback(() => {
    const r = run.current;
    if (r) {
      cancelAnimationFrame(r.raf);
      r.pb.stop();
      r.sched?.stop();
      run.current = null;
    }
    audioRef.current?.allNotesOff();
  }, []);
  const stop = useCallback(() => {
    stopSound();
    setPlaying(false);
    setPos(null);
    setGrooveBeat(null);
    lastBeat.current = -1;
    lastPos.current = "";
  }, [stopSound]);
  useEffect(() => stop, [stop]);

  /** Play a metered example: the click and the notes share one audio-clock origin, so they cannot
   *  drift apart. A vamp is scheduled several passes ahead so the repeat has no gap. */
  const startMeter = useCallback(
    async (withCountIn: boolean) => {
      const m = example.meter;
      const a = audio();
      if (!m) return;
      if (!(await a.resume()) || !a.context) {
        setProblem("This browser could not start sound. The notes are still shown on the keyboard.");
        return;
      }
      setProblem(null);
      stopSound();
      const ctx = a.context;
      const cfg = liveRef.current;
      const passes = cfg.loop ? 8 : 1;
      const plan = exampleRun(example, cfg.tempo, { countIn: withCountIn && cfg.countIn, style: cfg.sound, passes });
      if (!plan) return;
      const shape = { time_signature: m.time_signature, total_beats: m.total_beats, bar_beats: m.bar_beats, click: m.click };
      const spb = beatSeconds(cfg.tempo);
      const clicker = createClicker(ctx, () => 0.6);
      const sched = new ClickScheduler({
        now: () => ctx.currentTime,
        // The count-in always sounds; the Metronome switch (read live) governs the clicks after it.
        play: (at, click) => (click.countIn || liveRef.current.metronome ? clicker(at, click) : undefined),
        setTimer: (fn, ms) => window.setTimeout(fn, ms),
        clearTimer: (id) => window.clearTimeout(id as number),
      });
      sched.start(plan.clicks[Symbol.iterator](), {});
      const musicAt = (sched.startedAt ?? ctx.currentTime) + plan.leadSeconds;
      const pb = a.scheduleAt(musicAt, plan.notes, cfg.layers);
      const leadBeats = plan.leadSeconds / spb;
      const tick = () => {
        const cur = run.current;
        if (!cur) return;
        const beat = (ctx.currentTime - musicAt) / spb;
        if (beat < 0) {
          const n = countInPulseAt(shape, Math.max(0, beat + leadBeats));
          setPos((p) => (p?.bar === 0 && p.pulse === n ? p : { bar: 0, pulse: n }));
          setIndex(0);
          setGrooveBeat(null);
          cur.raf = requestAnimationFrame(tick);
          return;
        }
        if (beat >= m.total_beats * passes - 1e-3) {
          if (liveRef.current.loop) void startMeter(false);
          else stop();
          return;
        }
        const within = beat % m.total_beats;
        setIndex(itemAtBeat(example, within));
        // Follow the groove note by note, but only when the groove itself is what is sounding.
        if (liveRef.current.sound === "feel" && (example.comping?.length ?? 0) > 0) {
          if (Math.abs(within - lastBeat.current) > 0.02) {
            lastBeat.current = within;
            setGrooveBeat(within);
          }
        } else if (lastBeat.current !== -1) {
          lastBeat.current = -1;
          setGrooveBeat(null);
        }
        const here = positionAt(shape, within);
        const key = `${here.bar}:${here.pulse}`;
        if (key !== lastPos.current) {
          lastPos.current = key;
          setPos({ bar: here.bar, pulse: here.pulse });
        }
        cur.raf = requestAnimationFrame(tick);
      };
      run.current = { pb, startedAt: performance.now(), raf: 0, sched };
      setIndex(0);
      setPlaying(true);
      run.current.raf = requestAnimationFrame(tick);
    },
    [audio, example, stop, stopSound],
  );

  // Changing the tempo, the accompaniment or repeat while playing carries on from the top.
  const restartKey = `${tempo}|${sound}|${loop}`;
  const lastRestart = useRef(restartKey);
  useEffect(() => {
    if (lastRestart.current === restartKey) return;
    lastRestart.current = restartKey;
    if (run.current && meter) void startMeter(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);


  // ---- keys pressed by the learner (mouse, touch or MIDI keyboard)
  const changeHeld = useCallback((f: (h: Held) => Held) => {
    heldRef.current = f(heldRef.current);
    setHeld(heldRef.current);
  }, []);
  const keyDown = useCallback(
    (n: number, v: number, source: Source) => {
      changeHeld((h) => press(h, n, source));
      void audio().resume().then((ok) => ok && audio().noteOn(n, v, prefsRef.current.layers));
    },
    [audio, changeHeld],
  );
  const keyUp = useCallback(
    (n: number, source: Source) => {
      changeHeld((h) => release(h, n, source));
      if (!isHeld(heldRef.current, n)) audio().noteOff(n); // another source may still be holding it
    },
    [audio, changeHeld],
  );

  const stopMine = useCallback(() => {
    setMine(false);
    heldRef.current = EMPTY_HELD;
    setHeld(EMPTY_HELD);
    achieved.current = false;
    audioRef.current?.allNotesOff();
  }, []);

  // While "Play it yourself" is on, this example owns the MIDI keyboard.
  useEffect(() => {
    if (!mine) return;
    return midi.claim({
      onMessage: (m: MidiMessage) => {
        if (m.type === "on") keyDown(m.note, m.velocity, "midi");
        else if (m.type === "off") keyUp(m.note, "midi");
        else if (m.type === "sustain") audioRef.current?.setSustain(m.on);
      },
      onLost: stopMine,
    });
  }, [mine, midi, keyDown, keyUp, stopMine]);

  const item = example.items[Math.min(index, example.items.length - 1)];
  // While a groove plays, the keys show the notes sounding right now (each in its hand's colour);
  // otherwise the chord of the selected part.
  const overlay = useMemo(() => (grooveBeat === null ? overlayForItem(example, index) : overlayAtBeat(example, index, grooveBeat)), [example, index, grooveBeat]);

  // Every note of the example, both hands, so a phone can show at least three octaves around them.
  const range = useMemo(() => {
    const all = example.items.flatMap((i) => i.midi);
    return all.length ? { low: Math.min(...all), high: Math.max(...all) } : null;
  }, [example]);

  const attempt = useMemo(() => (mine && item ? judgeItem(item.midi, heldNotes(held)) : null), [mine, item, held]);
  useEffect(() => {
    if (!mine) return;
    if (attempt?.state === "correct") {
      achieved.current = true;
      setDone((d) => (d.includes(index) ? d : [...d, index]));
    } else if (attempt?.state === "waiting" && achieved.current) {
      // Everything was let go after a right answer: on to the next part.
      achieved.current = false;
      setIndex((i) => Math.min(i + 1, example.items.length - 1));
    }
  }, [attempt, mine, index, example.items.length]);
  useEffect(() => {
    achieved.current = false;
  }, [index]);
  const finished = mine && example.items.length > 0 && done.length >= example.items.length;

  useEffect(() => {
    const el = scrollRef.current;
    const mid = item ? centreOfItem(item) : null;
    const k = mid === null ? undefined : keyFor(mid);
    if (el && k) el.scrollLeft = Math.max(0, (k.x + 0.5) * (fitW ?? prefs.keyWidth) - el.clientWidth / 2);
  }, [item, prefs.keyWidth, fitW]);

  const playAll = async () => {
    if (playing) return stop();
    if (mine) stopMine();
    if (meter) return startMeter(true);
    const a = audio();
    if (!(await a.resume())) {
      setProblem("This browser could not start sound. The notes are still shown on the keyboard.");
      return;
    }
    setProblem(null);
    a.allNotesOff();
    const pb = a.schedule(eventsFor(example), example.tempo, prefs.layers);
    const secondsPerBeat = 60 / example.tempo;
    const end = exampleBeats(example) * secondsPerBeat + 0.3;
    const startedAt = performance.now();
    const tick = () => {
      const elapsed = (performance.now() - startedAt) / 1000;
      if (elapsed >= end) return stop();
      setIndex(itemAtBeat(example, elapsed / secondsPerBeat));
      if (run.current) run.current.raf = requestAnimationFrame(tick);
    };
    run.current = { pb, startedAt, raf: 0 };
    setIndex(itemAtBeat(example, 0));
    setPlaying(true);
    run.current.raf = requestAnimationFrame(tick);
  };


  const toggleMine = () => {
    if (mine) return stopMine();
    stop();
    setDone([]);
    setIndex(0);
    setProblem(null);
    setMine(true);
    void audio().resume().then((ok) => {
      if (!ok) setProblem("This browser could not start sound. You can still play along; the screen will judge what you press.");
    });
  };

  const hearItem = async (i: number) => {
    stop();
    if (mine) {
      // In play-yourself mode a part button just chooses which part to try.
      setIndex(i);
      return;
    }
    setIndex(i);
    const it = example.items[i];
    if (!it || !(await audio().resume())) return;
    audio().schedule([{ notes: it.midi, start: 0, duration: example.type === "scale" ? 1 : 2.5 }], 100, prefs.layers);
  };

  return (
    <figure className="my-4 rounded-xl border border-line bg-surface p-3" aria-label={example.caption}>
      <PianoKeyboard
        keyWidth={prefs.keyWidth}
        onFit={setFitW}
        minOctaves={3}
        centreOn={range}
        held={new Set(heldNotes(held))}
        overlay={overlay}
        labels={{ mode: "none", accidentals: prefs.accidentals, middleC: prefs.middleC, unicode: prefs.unicode }}
        scrollRef={scrollRef}
        onKeyDown={(n, v) => keyDown(n, v, "pointer")}
        onKeyUp={(n) => keyUp(n, "pointer")}
      />
      {hasRoll(example) ? <ExampleRoll example={example} activeItem={index} playhead={grooveBeat} /> : null}
      <figcaption className="mt-3 text-sm">{prettyNote(example.caption)}</figcaption>
      {meter && feel ? (
        <div className="mt-3 space-y-3 rounded-lg bg-surface-2 p-3">
          <MeterStrip
            timeSignature={meter.time_signature}
            feel={feel}
            pulses={pulsesOf({ click: meter.click, time_signature: meter.time_signature })}
            active={pos ? pos.pulse : null}
            bar={pos && pos.bar > 0 ? pos.bar : null}
            bars={pos && pos.bar > 0 ? meter.bars : undefined}
            countingIn={pos?.bar === 0}
          />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <label className="block min-w-[10rem] flex-1 text-sm">
              <span className="mb-1 flex justify-between font-medium">
                <span>Tempo</span>
                <span className="text-muted">{tempo} BPM</span>
              </span>
              <input
                type="range" min={30} max={200} value={tempo} aria-label="Tempo"
                onChange={(e) => setTempo(Number(e.target.value))}
                className="w-full accent-[rgb(var(--c-accent))]"
              />
              {feltTempoText(tempo, feel) ? <span className="block text-xs text-muted">= {feltTempoText(tempo, feel)}</span> : null}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {([["Repeat", loop, setLoop], ["Metronome", metronome, setMetronome], ["Count-in", countIn, setCountIn]] as const).map(([label, on, set]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set(!on)}
                  className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${on ? "border-accent bg-accent-soft" : "border-line bg-surface hover:bg-surface-2"}`}
                >
                  {label}
                </button>
              ))}
              {(example.comping?.length ?? 0) > 0 ? (
                <button
                  type="button"
                  aria-pressed={sound === "feel"}
                  onClick={() => setSound(sound === "feel" ? "block" : "feel")}
                  className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${sound === "feel" ? "border-accent bg-accent-soft" : "border-line bg-surface hover:bg-surface-2"}`}
                  title="Play the bass and comping pattern of this time signature, or hold each chord"
                >
                  {sound === "feel" ? "Meter feel" : "Held chords"}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void playAll()} className={buttonStyles({ variant: "primary" })}>
          {playing ? <Pause aria-hidden className="h-4 w-4" /> : <Play aria-hidden className="h-4 w-4" />}
          {playing ? "Stop" : "Play"}
        </button>
        {midi.available ? (
          <button type="button" aria-pressed={mine} onClick={toggleMine} className={buttonStyles({ variant: mine ? "primary" : "secondary" })}>
            <Hand aria-hidden className="h-4 w-4" />
            {mine ? "Stop playing" : "Play it yourself"}
          </button>
        ) : null}
        {example.items.length > 1 ? (
          <ol className="flex flex-wrap gap-1.5" aria-label="Parts of this example">
            {example.items.map((it, i) => (
              <li key={`${it.label}-${i}`}>
                <button
                  type="button"
                  aria-current={i === index ? "true" : undefined}
                  onClick={() => void hearItem(i)}
                  className={`min-h-11 rounded-lg border px-3 text-sm ${i === index ? "border-accent bg-accent-soft font-semibold" : "border-line hover:bg-surface-2"}`}
                >
                  {mine && done.includes(i) ? <Check aria-label="Played" className="mr-1 inline h-3.5 w-3.5 text-accent" /> : null}
                  {prettyNote(it.label)}
                  {it.detail && example.type !== "interval" ? <span className="ml-1.5 text-xs text-muted">{it.detail}</span> : null}
                  {meter && barOfItem(example, i) ? <span className="ml-1.5 text-xs text-muted">bar {barOfItem(example, i)}</span> : null}
                </button>
              </li>
            ))}
          </ol>
        ) : item ? (
          <p className="text-sm text-muted">{item.notes.map(prettyNote).join("  ")}</p>
        ) : null}
      </div>
      {mine ? (
        <p role="status" aria-live="polite" className={`mt-2 text-sm font-medium ${attempt?.state === "wrong" ? "text-danger" : attempt?.state === "correct" ? "text-accent" : ""}`}>
          {finished ? `Well done: you played all ${example.items.length} ${example.items.length === 1 ? "part" : "parts"}. Press a part above to try it again.` : feedbackText(attempt, item?.midi.length ?? 0)}
        </p>
      ) : null}
      {problem ? <p className="mt-2 text-sm text-danger" role="alert">{problem}</p> : null}
    </figure>
  );
}
