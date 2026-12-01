"use client";

import { ChevronDown, ChevronUp, Pause, Play, Repeat, Timer } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SaveToLibrary } from "@/components/library/SaveToLibrary";
import { MeterStrip } from "@/components/movements/MeterStrip";
import { PianoLoader } from "@/components/ui/PianoLoader";
import { SlowHint } from "@/components/ui/SlowHint";
import { cachedMovement, loadMovement } from "@/lib/movements/cache";
import { useTier } from "@/components/billing/TierContext";
import { focusSpan, guidesFor, progressionSpan } from "@/lib/movements/guides";
import { type ProgressionSettings, serializeProgression } from "@/lib/library/progression";
import { Notice } from "@/components/ui/Notice";
import { Skeleton } from "@/components/ui/Skeleton";
import { buttonStyles } from "@/components/ui/button";
import { PianoKeyboard } from "@/components/piano/PianoKeyboard";
import { prettyNote } from "@/components/piano/shared";
import { type ApiResult, failureText } from "@/lib/api";
import {
  type Built,
  LEVELS,
  LEVEL_INFO,
  type Level,
  type MovementDetail,
  type Step,
  type Version,
  adminPreview,
  getMovement,
} from "@/lib/movements/api";
import {
  BOTH_HANDS,
  type Hands,
  beatSeconds,
  centreMidi,
  notesFrom,
  overlayFromStep,
  resumeBeat,
  type SoundStyle,
  stepAtBeat,
  stepEvent,
} from "@/lib/movements/playback";
import { clicksFor, countInLength, countInPulseAt, pulsesOf } from "@/lib/movements/count";
import { feelOf, feltTempoText, meterChoices, meterLabel, parseMeter, positionAt, sameMeter, stepWhen } from "@/lib/movements/meter";
import { type Playback, PianoAudio } from "@/lib/piano/audio";
import { ClickScheduler, createClicker } from "@/lib/practice/metronome";
import { WHITE_COUNT, keyFor } from "@/lib/piano/keys";
import { DEFAULT_PREFS, type Prefs, STORAGE_KEY, loadPrefs } from "@/lib/piano/prefs";
import { useStickyScrollPadding } from "@/lib/useStickyScrollPadding";

type HandMode = "both" | "L" | "R";
const HANDS: Record<HandMode, Hands> = { both: BOTH_HANDS, L: { L: true, R: false }, R: { L: false, R: true } };
const HAND_LABEL: Record<HandMode, string> = { both: "Both hands", L: "Left hand only", R: "Right hand only" };

type Source = { slug: string; previewId?: undefined } | { previewId: string; slug?: undefined };

function useMovement(source: Source, tonic: string | null, meter: string | null) {
  // A progression seen before opens at once from the cache; the network is only asked when needed.
  const start = source.slug ? cachedMovement(source.slug, tonic, meter) : null;
  const [state, setState] = useState<{ detail: MovementDetail | null; error: string | null; loading: boolean }>({
    detail: start,
    error: null,
    loading: start === null,
  });
  const id = source.slug ?? source.previewId;
  useEffect(() => {
    let cancelled = false;
    const have = source.slug ? cachedMovement(source.slug, tonic, meter) : null;
    if (have) {
      setState({ detail: have, error: null, loading: false });
      return;
    }
    setState((s) => ({ ...s, loading: true, error: null }));
    const request: Promise<ApiResult<MovementDetail>> = source.previewId
      ? adminPreview(source.previewId).then((r) =>
          r.ok ? { ok: true as const, data: { movement: r.data.movement, live: true, score_meaning: "" } } : r,
        )
      : loadMovement(source.slug as string, tonic, meter);
    void request.then((r) => {
      if (cancelled) return;
      setState(r.ok ? { detail: r.data, error: null, loading: false } : { detail: null, error: failureText(r), loading: false });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, tonic, meter]);
  return state;
}

/** A switch that is an icon on a phone and icon plus word from `sm` up. */
function Toggle({ on, onClick, label, children }: { on: boolean; onClick: () => void; label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-sm font-semibold sm:px-3 ${on ? "border-accent bg-accent-soft" : "border-line bg-surface hover:bg-surface-2"}`}
    >
      {children}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

/** Settings to start from (a saved progression opened from My Library). */
export type InitialSettings = Partial<Omit<ProgressionSettings, "slug">>;

export function MovementPlayer(source: Source & { initial?: InitialSettings }) {
  const initial = source.initial;
  const free = useTier() === "free"; // the free version plays a starter as written: no other key or time signature
  const [tonic, setTonic] = useState<string | null>(free ? null : (initial?.tonic ?? null));
  const [meter, setMeter] = useState<string | null>(free ? null : (initial?.meter ?? null)); // null: the movement's own time signature
  const { detail, error, loading } = useMovement(source, tonic, meter);
  const movement: Built | null = detail?.movement ?? null;
  // The time signature the movement was written in, so the picker can say "(original)".
  const homeMeter: number[] | null = detail?.original_time_signature ?? (movement && meter === null ? movement.time_signature : null);

  const [level, setLevel] = useState<Level>(initial?.level ?? "intermediate");
  const [compare, setCompare] = useState<Level | null>(null);
  const [handMode, setHandMode] = useState<HandMode>(initial?.hands ?? "both");
  const [tempo, setTempo] = useState(initial?.tempo ?? 80);
  const [loop, setLoop] = useState(true);
  const [metronome, setMetronome] = useState(true);
  const [countIn, setCountIn] = useState(true);
  const [countNum, setCountNum] = useState<number | null>(null); // which count-in beat is sounding
  const [pianoOpen, setPianoOpen] = useState(true); // hide the keys to see every option
  const [guideOn, setGuideOn] = useState(true); // fit the keys to the notes, with hand trails and arrows
  const [sound, setSound] = useState<SoundStyle>("feel"); // the meter's comping pattern, or held chords
  const [pos, setPos] = useState<{ bar: number; pulse: number } | null>(null); // where the music is in the bar grid
  const lastPos = useRef("");
  const [playing, setPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [picked, setPicked] = useState(0);
  const [audioProblem, setAudioProblem] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [held, setHeld] = useState<ReadonlySet<number>>(new Set());

  const stageRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<PianoAudio | null>(null);
  // `musicAt` is the audio-clock time at which `fromBeat` sounds; before it the count-in is clicking.
  const run = useRef<{ pb: Playback; sched: ClickScheduler; musicAt: number; lead: number; fromBeat: number; tempo: number; raf: number } | null>(null);

  const versions = useMemo(() => new Map<Level, Version>((movement?.versions ?? []).map((v) => [v.level, v])), [movement]);
  const available = LEVELS.filter((l) => versions.has(l));
  const version = versions.get(level) ?? versions.get(available[0] as Level);
  const hands = HANDS[handMode];
  const feel = useMemo(() => (version ? feelOf(version) : null), [version]);
  const pulses = useMemo(() => (version ? pulsesOf(version) : []), [version]);

  // What the loop callbacks need, kept in a ref so they never read stale values.
  const live = useRef({ version, hands, tempo, loop, layers: prefs.layers, metronome, countIn, sound });
  live.current = { version, hands, tempo, loop, layers: prefs.layers, metronome, countIn, sound };

  const audio = useCallback(() => (audioRef.current ??= new PianoAudio()), []);

  useEffect(() => setPrefs(loadPrefs(window.localStorage)), []);
  useEffect(() => {
    audio().setVolume(prefs.volume);
    audio().setTuning(prefs.a4);
  }, [audio, prefs.volume, prefs.a4]);

  // First load (or a new movement): pick a level that exists and the movement's own tempo.
  const slugRef = useRef<string | null>(null);
  const firstLoad = useRef(true);
  useEffect(() => {
    if (!movement) return;
    if (slugRef.current !== movement.slug) {
      slugRef.current = movement.slug;
      // A saved progression keeps the tempo it was saved with; otherwise the movement's own.
      setTempo(firstLoad.current && initial?.tempo ? initial.tempo : movement.tempo);
      firstLoad.current = false;
      setCompare(null);
      setPicked(0);
    }
    const have = movement.versions.map((v) => v.level);
    setLevel((l) => (have.includes(l) ? l : (have[0] as Level)));
    setCompare((c) => (c && have.includes(c) ? c : null));
  }, [movement]);

  const stopSound = useCallback(() => {
    const r = run.current;
    if (r) {
      cancelAnimationFrame(r.raf);
      r.pb.stop();
      r.sched.stop();
      run.current = null;
    }
    audioRef.current?.allNotesOff();
  }, []);

  const stop = useCallback(() => {
    stopSound();
    setPlaying(false);
    setCountNum(null);
    setPos(null);
    lastPos.current = "";
    if (progressRef.current) progressRef.current.style.width = "0%";
  }, [stopSound]);

  const startFrom = useCallback(
    async (fromBeat: number, withCountIn = false) => {
      const a = audio();
      if (!(await a.resume()) || !a.context) {
        setAudioProblem("This browser could not start sound. The chords are still shown on the keyboard.");
        return;
      }
      setAudioProblem(null);
      stopSound();
      const ctx = a.context;
      const { version: v, hands: h, tempo: t, layers } = live.current;
      if (!v) return;
      const spb = beatSeconds(t);
      const lead = withCountIn && live.current.countIn && fromBeat <= 1e-6 ? countInLength(v) : 0;
      // Clicks and notes share one origin on the audio clock, so they cannot drift apart.
      const clicker = createClicker(ctx, () => 0.6);
      const sched = new ClickScheduler({
        now: () => ctx.currentTime,
        // The count-in always sounds; the Metronome switch (read live) governs the clicks after it.
        play: (at, click) => (click.countIn || live.current.metronome ? clicker(at, click) : undefined),
        setTimer: (fn, ms) => window.setTimeout(fn, ms),
        clearTimer: (id) => window.clearTimeout(id as number),
      });
      const clicks = clicksFor(v, fromBeat, t, lead > 0);
      sched.start(clicks[Symbol.iterator](), {});
      const origin = sched.startedAt ?? ctx.currentTime;
      const musicAt = origin + lead * spb;
      const pb = a.scheduleAt(musicAt, notesFrom(v, fromBeat, h, t, live.current.sound), layers);
      const tick = () => {
        const cur = run.current;
        const lv = live.current.version;
        if (!cur || !lv) return;
        const beat = cur.fromBeat + (ctx.currentTime - cur.musicAt) / beatSeconds(cur.tempo);
        if (beat < cur.fromBeat - 1e-6) {
          // Counting in: show 1, 2, 3 … and keep the first chord on screen.
          const n = countInPulseAt(lv, Math.max(0, beat - cur.fromBeat + cur.lead));
          setCountNum(n);
          setPos((p) => (p?.pulse === n && p.bar === 0 ? p : { bar: 0, pulse: n }));
          cur.raf = requestAnimationFrame(tick);
          return;
        }
        setCountNum(null);
        if (beat >= lv.total_beats) {
          if (live.current.loop) void startFrom(0);
          else stop();
          return;
        }
        setActiveStep(stepAtBeat(lv, beat));
        const here = positionAt(lv, beat);
        const key = `${here.bar}:${here.pulse}`;
        if (key !== lastPos.current) {
          lastPos.current = key;
          setPos({ bar: here.bar, pulse: here.pulse });
        }
        if (progressRef.current) progressRef.current.style.width = `${(beat / lv.total_beats) * 100}%`;
        cur.raf = requestAnimationFrame(tick);
      };
      run.current = { pb, sched, musicAt, lead, fromBeat, tempo: t, raf: 0 };
      setActiveStep(stepAtBeat(v, fromBeat));
      setPlaying(true);
      run.current.raf = requestAnimationFrame(tick);
    },
    [audio, stop, stopSound],
  );

  /** The beat sounding now; negative while the count-in clicks. */
  const beatNow = (): number => {
    const r = run.current;
    const ctx = audioRef.current?.context;
    return r && ctx ? r.fromBeat + (ctx.currentTime - r.musicAt) / beatSeconds(r.tempo) : 0;
  };

  // Changing the version, the hands or the tempo while playing carries on from the same place.
  const restartKey = `${version?.level}|${handMode}|${tempo}|${sound}`;
  const lastRestart = useRef(restartKey);
  useEffect(() => {
    if (lastRestart.current === restartKey) return;
    lastRestart.current = restartKey;
    if (run.current && version) {
      const b = beatNow();
      void startFrom(resumeBeat(b, version), b < 0); // still counting in: count in again
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  useEffect(() => () => stopSound(), [stopSound]);
  useEffect(() => stop, [tonic, meter, stop]); // leaving a key or a time signature stops the music in the old one

  const shown = playing ? activeStep : picked;
  const step: Step | undefined = version?.steps[Math.min(shown, (version?.steps.length ?? 1) - 1)];
  const overlay = useMemo(() => (step ? overlayFromStep(step, hands) : null), [step, hands]);

  // What the keyboard teaches: the range of the whole progression (so every note is on screen with
  // no swiping), where each hand just was and goes next, and how each voice moves.
  const stepIndex = version ? Math.min(shown, version.steps.length - 1) : 0;
  const prevStep = version && stepIndex > 0 ? (version.steps[stepIndex - 1] ?? null) : null;
  const nextStep = version ? (version.steps[stepIndex + 1] ?? null) : null;
  const span = useMemo(() => (version && guideOn ? progressionSpan(version.steps, hands) : null), [version, guideOn, hands]);
  const rangeSpan = useMemo(() => (version ? progressionSpan(version.steps, hands) : null), [version, hands]);
  const focus = useMemo(() => (step && guideOn ? focusSpan(prevStep, step, nextStep, hands) : null), [step, prevStep, nextStep, guideOn, hands]);
  const guides = useMemo(() => (step && guideOn ? guidesFor(prevStep, step, nextStep, hands) : null), [step, prevStep, nextStep, guideOn, hands]);

  const [fitW, setFitW] = useState<number | null>(null);
  useEffect(() => {
    if (guideOn) return; // with guides on, the keyboard places itself
    const el = scrollRef.current;
    const mid = step ? centreMidi(step) : null;
    const k = mid === null ? undefined : keyFor(mid);
    if (el && k) el.scrollLeft = Math.max(0, (k.x + 0.5) * (fitW ?? prefs.keyWidth) - el.clientWidth / 2);
  }, [step, prefs.keyWidth, guideOn, fitW]);

  const audition = async (index: number) => {
    const v = live.current.version;
    if (!v) return;
    stop();
    setPicked(index);
    if (!(await audio().resume())) return;
    const s = v.steps[index];
    if (s) audio().schedule(stepEvent(s, hands), 120, prefs.layers);
  };

  useStickyScrollPadding(stageRef, Boolean(movement && version));

  const keyChoices = movement?.transposition_options ?? [];
  const homeTonic = movement?.key.tonic ?? "";

  if (loading && !movement) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading movement">
        <PianoLoader label="Loading progression" />
        <Skeleton className="h-52 sm:h-60" />
        <Skeleton className="h-32" />
        <SlowHint>Still loading. A slow connection can take a few seconds; it will appear as soon as it arrives.</SlowHint>
      </div>
    );
  }
  if (error || !movement || !version) {
    return <Notice tone="error">{error ?? "This movement could not be loaded."}</Notice>;
  }

  const columns: Level[] = compare && compare !== level ? [level, compare] : [level];

  return (
    <div className="space-y-6">
      <div ref={stageRef} className="sticky top-[3.6rem] z-10 lg:top-2 [@media(max-height:620px)]:static">
        <div className={`rounded-xl border border-line bg-surface p-2 shadow-md transition-opacity sm:p-3 ${loading ? "opacity-70" : ""}`} aria-busy={loading}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (playing ? stop() : void startFrom(0, true))}
              className={`${buttonStyles({ variant: "primary" })} min-h-11 shrink-0`}
            >
              {playing ? <Pause aria-hidden className="h-4 w-4" /> : <Play aria-hidden className="h-4 w-4" />}
              {playing ? "Stop" : "Play"}
            </button>
            <div className="min-w-0 flex-1 leading-tight" aria-live="polite">
              {overlay ? (
                <>
                  <span className="block truncate text-sm font-semibold">
                    {countNum !== null ? <span className="mr-1.5 text-xl font-extrabold" aria-label={`Count ${countNum}`}>{countNum}</span> : null}
                    {prettyNote(overlay.title)}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {countNum !== null ? "Count-in" : playing ? "Playing" : "Showing"}
                    {step ? ` · ${step.inversion}` : ""}
                  </span>
                </>
              ) : null}
            </div>
            <div className="flex shrink-0 gap-1.5">
              <Toggle on={loop} onClick={() => setLoop((l) => !l)} label="Loop"><Repeat aria-hidden className="h-4 w-4" /></Toggle>
              <Toggle on={metronome} onClick={() => setMetronome((m) => !m)} label="Metronome"><Timer aria-hidden className="h-4 w-4" /></Toggle>
              <Toggle on={countIn} onClick={() => setCountIn((c) => !c)} label="Count-in"><span aria-hidden className="text-xs font-bold">1·2</span></Toggle>
              <button
                type="button"
                aria-expanded={pianoOpen}
                aria-label={pianoOpen ? "Hide the piano" : "Show the piano"}
                title={pianoOpen ? "Hide the piano to see all the options" : "Show the piano"}
                onClick={() => setPianoOpen((o) => !o)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-surface hover:bg-surface-2"
              >
                {pianoOpen ? <ChevronUp aria-hidden className="h-4 w-4" /> : <ChevronDown aria-hidden className="h-4 w-4" />}
              </button>
            </div>
          </div>
          {pianoOpen ? (
            <div className="mt-2">
          {feel ? (
            <div className="mb-1.5">
              <MeterStrip
                timeSignature={version.time_signature}
                feel={feel}
                pulses={pulses}
                active={pos ? pos.pulse : null}
                bar={pos && pos.bar > 0 ? pos.bar : null}
                bars={pos && pos.bar > 0 ? positionAt(version, 0).bars : undefined}
                countingIn={pos?.bar === 0}
              />
            </div>
          ) : null}
          <PianoKeyboard
            keyWidth={prefs.keyWidth}
            onFit={setFitW}
            span={span}
            minOctaves={5}
            centreOn={rangeSpan}
            focus={focus}
            guides={guides}
            held={held}
            overlay={overlay}
            labels={{ mode: prefs.labels, accidentals: prefs.accidentals, middleC: prefs.middleC, unicode: prefs.unicode }}
            scrollRef={scrollRef}
            onKeyDown={(n, v) => {
              void audio().resume().then(() => audio().noteOn(n, v, prefs.layers));
              setHeld((h) => new Set(h).add(n));
            }}
            onKeyUp={(n) => {
              audio().noteOff(n);
              setHeld((h) => {
                const next = new Set(h);
                next.delete(n);
                return next;
              });
            }}
          />
          <div className="mt-2 h-1 overflow-hidden rounded bg-surface-2" aria-hidden>
            <div ref={progressRef} className="h-full w-0 bg-accent" />
          </div>
            </div>
          ) : null}
        </div>
      </div>

      <details className="rounded-xl border border-line bg-surface p-3 text-sm">
        <summary className="min-h-9 cursor-pointer font-semibold">How to read the keys</summary>
          <ul className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted" aria-label="What the marks on the keys mean">
            <li className="flex items-center gap-1.5"><span aria-hidden className="h-3.5 w-3.5 rounded-full border-2 border-key-white bg-dot ring-1 ring-line" /> Root</li>
            <li className="flex items-center gap-1.5"><span aria-hidden className="h-3.5 w-3.5 rounded-full border-2 border-dot bg-dot-soft" /> Chord tone</li>
            <li className="flex items-center gap-1.5"><span aria-hidden className="h-3.5 w-3.5 rounded-full border-2 border-dashed border-muted bg-key-white" /> Added note</li>
            <li className="flex items-center gap-1.5"><span aria-hidden className="h-3.5 w-3.5 rounded-sm border-2 border-dot bg-dot-soft" /> Bass note (square)</li>
            <li className="flex items-center gap-1.5"><span aria-hidden className="h-2 w-5 rounded-sm bg-hand-left" /> Left hand (blue)</li>
            <li className="flex items-center gap-1.5"><span aria-hidden className="h-2 w-5 rounded-sm bg-hand-right" /> Right hand (amber)</li>
            {guideOn ? (
              <>
                <li className="flex items-center gap-1.5"><span aria-hidden className="h-3.5 w-5 rounded-sm bg-gradient-to-t from-fg/40 to-transparent" /> Just played (fading trail)</li>
                <li className="flex items-center gap-1.5"><span aria-hidden className="h-3.5 w-3.5 rounded-full border-2 border-dashed border-muted" /> Coming next</li>
                <li className="flex items-center gap-1.5"><span aria-hidden className="text-base leading-none">⤳</span> Arrow: the finger moves here · bar: note stays</li>
              </>
            ) : null}
          </ul>
          <button
            type="button"
            aria-pressed={guideOn}
            onClick={() => setGuideOn((g) => !g)}
            className="mt-2.5 min-h-11 rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:bg-surface-2"
          >
            {guideOn ? "Guides on: big keys, trails and arrows" : "Guides off: show the whole keyboard"}
          </button>
      </details>

      {audioProblem ? <Notice tone="error">{audioProblem}</Notice> : null}
      {detail?.live && !source.previewId ? (
        <Notice>
          Built just now{tonic ? <> in {prettyNote(tonic)}</> : null}
          {meter ? <> in {meter}</> : null} from the same chord pattern. The reviewed version is in{" "}
          {tonic ? prettyNote(homeTonic) : meterLabel(homeMeter ?? movement.time_signature)}.
        </Notice>
      ) : null}
      {source.previewId ? <Notice>Preview of an unpublished movement. Learners cannot see this.</Notice> : null}

      <section className="grid gap-5 rounded-xl border border-line bg-surface p-5 lg:grid-cols-4" aria-label="Practice controls">
        <fieldset className="lg:col-span-2">
          <legend className="mb-1.5 text-sm font-medium">Level</legend>
          <div className="flex flex-wrap gap-1.5">
            {available.map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={level === l}
                onClick={() => {
                  setLevel(l);
                  if (compare === l) setCompare(null);
                }}
                className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${level === l ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface hover:bg-surface-2"}`}
              >
                {LEVEL_INFO[l].label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted">{version.voicing_type}</p>
          {available.length > 1 ? (
            <label className="mt-3 flex min-h-11 items-center gap-2 text-sm">
              <span className="font-medium">Compare with</span>
              <select
                value={compare ?? ""}
                onChange={(e) => setCompare((e.target.value || null) as Level | null)}
                className="min-h-11 rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="">Nothing</option>
                {available.filter((l) => l !== level).map((l) => (
                  <option key={l} value={l}>{LEVEL_INFO[l].label}</option>
                ))}
              </select>
            </label>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Hands</legend>
          <div className="flex flex-col gap-1.5">
            {(Object.keys(HANDS) as HandMode[]).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={handMode === m}
                onClick={() => setHandMode(m)}
                className={`min-h-11 rounded-lg border px-3 text-left text-sm font-semibold ${handMode === m ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface hover:bg-surface-2"}`}
              >
                {HAND_LABEL[m]}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="space-y-4">
          <label className="block text-sm">
            <span className="mb-1.5 flex justify-between font-medium">
              <span>Tempo</span>
              <span className="text-muted">{tempo} BPM</span>
            </span>
            <input
              type="range" min={30} max={200} value={tempo}
              onChange={(e) => setTempo(Number(e.target.value))}
              className="w-full accent-[rgb(var(--c-accent))]"
            />
            {feel && feltTempoText(tempo, feel) ? <span className="mt-1 block text-xs text-muted">= {feltTempoText(tempo, feel)}</span> : null}
          </label>
          {!source.previewId ? (
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">Time signature</span>
              <select
                disabled={free}
                value={meter ?? meterLabel(homeMeter ?? movement.time_signature)}
                onChange={(e) => {
                  const next = parseMeter(e.target.value);
                  setMeter(next && homeMeter && sameMeter(next, homeMeter) ? null : e.target.value);
                }}
                className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                {meterChoices(homeMeter ?? movement.time_signature).map((m) => (
                  <option key={meterLabel(m)} value={meterLabel(m)}>
                    {meterLabel(m)}{homeMeter && sameMeter(m, homeMeter) ? " (original)" : ""}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-muted">{free ? "Changing the time signature is part of the full version." : "The chords, bars, click and accompaniment all follow it."}</span>
            </label>
          ) : null}
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Accompaniment</legend>
            <div className="flex gap-1.5">
              {([["feel", "Meter feel"], ["block", "Held chords"]] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={sound === k}
                  onClick={() => setSound(k)}
                  className={`min-h-11 flex-1 rounded-lg border px-2 text-sm font-semibold ${sound === k ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface hover:bg-surface-2"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          {!source.previewId ? (
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">Key</span>
              <select
                disabled={free}
                value={tonic ?? homeTonic}
                onChange={(e) => setTonic(e.target.value === homeTonic ? null : e.target.value)}
                className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              >
                {keyChoices.map((k) => (
                  <option key={k} value={k}>
                    {prettyNote(k)} {movement.key.mode}{k === homeTonic ? " (original)" : ""}
                  </option>
                ))}
              </select>
              {free ? <span className="mt-1 block text-xs text-muted">Other keys are part of the full version.</span> : null}
              {loading ? <span className="mt-1 block text-xs text-muted" role="status">Working out the voicings…</span> : null}
            </label>
          ) : null}
        </div>
      </section>

      <div className={`grid gap-5 ${columns.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {columns.map((lv) => {
          const v = versions.get(lv);
          if (!v) return null;
          return (
            <section key={lv} aria-label={`${LEVEL_INFO[lv].label} version`} className="rounded-xl border border-line bg-surface p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">{LEVEL_INFO[lv].label}</h2>
                {columns.length > 1 ? (
                  <button
                    type="button"
                    aria-pressed={level === lv}
                    onClick={() => setLevel(lv)}
                    className={buttonStyles({ variant: level === lv ? "primary" : "secondary" })}
                  >
                    {level === lv ? "Hearing this" : "Hear this version"}
                  </button>
                ) : null}
              </div>
              <p className="mb-3 text-xs text-muted">{v.voicing_type}</p>
              <ol className="space-y-2">
                {v.steps.map((s) => {
                  const current = s.index === Math.min(shown, v.steps.length - 1);
                  return (
                    <li key={s.index} className="[contain-intrinsic-size:auto_132px] [content-visibility:auto]">
                      <button
                        type="button"
                        onClick={() => void audition(s.index)}
                        aria-current={current ? "step" : undefined}
                        className={`w-full rounded-lg border p-3 text-left transition-colors ${current ? "border-accent bg-accent-soft" : "border-line hover:bg-surface-2"}`}
                      >
                        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                          <span className="text-lg font-bold">{prettyNote(s.symbol)}</span>
                          <span className="text-sm text-muted">
                            {s.roman ? `${s.roman} · ` : ""}{stepWhen(s)}
                          </span>
                        </span>
                        <span className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-sm">
                          <span className="font-medium text-hand-left">Left</span>
                          <span>{s.left_names.length ? s.left_names.map(prettyNote).join("  ") : "rests"}</span>
                          <span className="font-medium text-hand-right">Right</span>
                          <span>{s.right_names.length ? s.right_names.map(prettyNote).join("  ") : "rests"}</span>
                        </span>
                        <span className="mt-1 block text-xs text-muted">
                          {s.inversion}
                          {s.role === "substitution" ? " · substitute chord" : ""}
                          {s.omitted.length ? ` · leaves out ${s.omitted.join(", ")}` : ""}
                        </span>
                      </button>
                      {s.explanation.length ? (
                        <details className="mt-1 px-1 text-xs text-muted">
                          <summary className="cursor-pointer py-1">Why this voicing</summary>
                          <ul className="list-disc space-y-0.5 pl-5">
                            {s.explanation.map((line) => <li key={line}>{line}</li>)}
                          </ul>
                        </details>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="mb-2 text-base font-semibold">Why it works</h2>
          <p className="max-w-[64ch] text-sm leading-relaxed">{version.theory_explanation || "No explanation yet."}</p>
          {movement.author ? <p className="mt-3 text-xs text-muted">By {movement.author}{movement.source ? ` · ${movement.source}` : ""}</p> : null}
        </div>
        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="mb-2 text-base font-semibold">How to practise</h2>
          <p className="max-w-[64ch] text-sm leading-relaxed">{version.practice}</p>
          {version.variations.length ? (
            <>
              <h3 className="mb-1 mt-4 text-sm font-semibold">Variations</h3>
              <ul className="list-disc space-y-1 pl-5 text-sm">{version.variations.map((x) => <li key={x}>{x}</li>)}</ul>
            </>
          ) : null}
        </div>
      </section>

      {version.warnings.length ? <Notice>{version.warnings.join(" ")}</Notice> : null}
      <p className="text-xs text-muted">
        Voicings are rule-based suggestions that are valid and playable, not the only way a pianist might play this.{" "}
        {detail?.score_meaning}
      </p>
      {!source.previewId && source.slug ? (
        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="mb-1 text-base font-semibold">My Library</h2>
          <p className="mb-3 text-sm text-muted">Save this progression with the key, level, hands and tempo you chose.</p>
          <SaveToLibrary
            kind="progression"
            defaultTitle={`${movement.name} in ${tonic ?? homeTonic}`.slice(0, 120)}
            build={() => ({ data: serializeProgression({ slug: source.slug as string, tonic, level, hands: handMode, tempo, meter }) })}
          />
        </section>
      ) : null}
      {!source.previewId ? (
        <Link href="/progressions" className={buttonStyles({ variant: "ghost" })}>← All movements</Link>
      ) : null}
    </div>
  );
}
