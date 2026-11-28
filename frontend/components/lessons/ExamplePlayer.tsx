"use client";

import { Check, Hand, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PianoKeyboard } from "@/components/piano/PianoKeyboard";
import { prettyNote } from "@/components/piano/shared";
import { buttonStyles } from "@/components/ui/button";
import type { Example } from "@/lib/lessons/api";
import { centreOfItem, eventsFor, exampleBeats, itemAtBeat, overlayForItem } from "@/lib/lessons/lesson";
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
  const run = useRef<{ pb: Playback; startedAt: number; raf: number } | null>(null);
  const audio = useCallback(() => (audioRef.current ??= new PianoAudio()), []);

  useEffect(() => setPrefs(loadPrefs(window.localStorage)), []);

  const stop = useCallback(() => {
    const r = run.current;
    if (r) {
      cancelAnimationFrame(r.raf);
      r.pb.stop();
      run.current = null;
    }
    audioRef.current?.allNotesOff();
    setPlaying(false);
  }, []);
  useEffect(() => stop, [stop]);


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
  const overlay = useMemo(() => overlayForItem(example, index), [example, index]);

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
    if (el && k) el.scrollLeft = Math.max(0, (k.x + 0.5) * prefs.keyWidth - el.clientWidth / 2);
  }, [item, prefs.keyWidth]);

  const playAll = async () => {
    if (playing) return stop();
    if (mine) stopMine();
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
        held={new Set(heldNotes(held))}
        overlay={overlay}
        labels={{ mode: "none", accidentals: prefs.accidentals, middleC: prefs.middleC, unicode: prefs.unicode }}
        scrollRef={scrollRef}
        onKeyDown={(n, v) => keyDown(n, v, "pointer")}
        onKeyUp={(n) => keyUp(n, "pointer")}
      />
      <figcaption className="mt-3 text-sm">{prettyNote(example.caption)}</figcaption>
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
