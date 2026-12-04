"use client";

import { type KeyboardEvent, type PointerEvent, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type ViewSpan, chooseView, fitToLit, octaveView } from "@/lib/piano/fit";
import type { Guides, Hand } from "@/lib/movements/guides";
import { keyFor } from "@/lib/piano/keys";
import type { Mark, Overlay } from "@/lib/piano/highlight";
import {
  BLACK_HEIGHT,
  KEYS,
  LOWEST_MIDI,
  HIGHEST_MIDI,
  type LabelOptions,
  type PianoKey,
  WHITE_COUNT,
  accessibleName,
  midiFromPoint,
  noteLabel,
  velocityFromY,
} from "@/lib/piano/keys";

type Props = {
  keyWidth: number;
  held: ReadonlySet<number>;
  overlay: Overlay | null;
  labels: Omit<LabelOptions, "spelling">;
  scrollRef: RefObject<HTMLDivElement | null>;
  /** Told the key width actually used, which differs from `keyWidth` on a phone where the keys
   *  are fitted to the screen. Anything that scrolls the keyboard should use this one. */
  onFit?: (keyWidth: number) => void;
  /** The lowest and highest note of the whole piece. With it the keys are made as big as fits so
   *  every note is visible without swiping; if they would be too small, the window follows `focus`. */
  span?: ViewSpan | null;
  /** On a phone, show at least this many octaves so every note of both hands is on screen.
   *  Three by default; pass 0 to turn it off. */
  minOctaves?: number;
  /** What the octave window is centred on when there is no `span` (the notes being taught). */
  centreOn?: ViewSpan | null;
  /** The range around the chord now sounding, for following the music when `span` is too wide. */
  focus?: ViewSpan | null;
  /** Where each hand just was, where it goes, and which notes move or stay. */
  guides?: Guides | null;
  onKeyDown: (midi: number, velocity: number) => void;
  onKeyUp: (midi: number) => void;
};

const keyboardHeight = (keyWidth: number): number => Math.round(Math.min(260, Math.max(150, keyWidth * 4.9)));

function Dot({ mark, size, bass }: { mark: Mark; size: number; bass: boolean }) {
  // Shape carries meaning as well as colour: a rounded square is the bass note.
  const shape = bass ? "rounded-md" : "rounded-full";
  const tone: Record<Mark["role"], string> = {
    root: "bg-dot text-white border-key-white",
    tone: "bg-dot-soft text-dot border-dot",
    extra: "bg-key-white text-key-ink border-muted border-dashed",
    scale: "bg-dot-soft text-dot border-dot",
  };
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size >= 18 ? 11 : 9 }}
      className={`flex items-center justify-center border-2 font-bold leading-none ${shape} ${tone[mark.role]}`}
    >
      {size >= 14 ? mark.label.slice(0, 3) : null}
    </span>
  );
}

export function PianoKeyboard({ keyWidth: preferred, held, overlay, labels, scrollRef, onFit, span, minOctaves = 3, centreOn, focus, guides, onKeyDown, onKeyUp }: Props) {
  // Measure our own box: on a phone the keys are sized to fill it exactly.
  const [boxWidth, setBoxWidth] = useState(0);
  const localScroll = useRef<HTMLDivElement | null>(null);
  const setScroll = useCallback(
    (el: HTMLDivElement | null) => {
      localScroll.current = el;
      (scrollRef as { current: HTMLDivElement | null }).current = el;
    },
    [scrollRef],
  );
  useEffect(() => {
    const el = localScroll.current;
    if (!el) return;
    const read = () => setBoxWidth(el.clientWidth);
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // The notes that are lit right now (both hands). The window is built so these are never cut off.
  const marksNow = overlay?.marks;
  const nextNow = guides?.next;
  const litLow = useMemo(() => {
    const all = [...(marksNow?.keys() ?? []), ...(nextNow ?? []).map((n) => n.midi)];
    return all.length ? Math.min(...all) : undefined;
  }, [marksNow, nextNow]);
  const litHigh = useMemo(() => {
    const all = [...(marksNow?.keys() ?? []), ...(nextNow ?? []).map((n) => n.midi)];
    return all.length ? Math.max(...all) : undefined;
  }, [marksNow, nextNow]);
  const lit = useMemo<ViewSpan | null>(() => (litLow !== undefined && litHigh !== undefined ? { low: litLow, high: litHigh } : null), [litLow, litHigh]);
  const view = useMemo(() => {
    if (minOctaves && boxWidth > 0 && boxWidth < 700) return octaveView(boxWidth, span ?? centreOn ?? lit, minOctaves);
    return fitToLit(chooseView(boxWidth, preferred, span), boxWidth, lit);
  }, [boxWidth, preferred, span, centreOn, minOctaves, lit]);
  const keyWidth = view.keyWidth;
  const fitted = view.mode === "free" && boxWidth > 0 && boxWidth < 700;
  const windowed = view.mode !== "free";
  useEffect(() => {
    onFit?.(keyWidth);
  }, [keyWidth, onFit]);
  // A phone keeps the piano short so the options below stay in view; larger screens get taller keys.
  const phone = boxWidth > 0 && boxWidth < 640;
  const height = phone
    ? Math.round(Math.min(150, Math.max(112, keyWidth * 3.8)))
    : windowed
      ? Math.round(Math.min(320, Math.max(190, keyWidth * 5.4)))
      : keyboardHeight(keyWidth);

  // Put the window where the music is: the whole range, or the chord now sounding.
  const startKey = view.mode === "span" ? view.start : 0;
  const whitesShown = view.mode === "span" ? view.whites : 0;
  const focusLow = focus?.low;
  const focusHigh = focus?.high;
  useEffect(() => {
    const el = localScroll.current;
    if (!el || view.mode === "free") return;
    if (view.mode === "span") {
      el.scrollLeft = Math.max(0, startKey * keyWidth - (el.clientWidth - whitesShown * keyWidth) / 2);
      return;
    }
    // Follow the chord, and make sure every lit note (both hands) is inside the window.
    const low = Math.min(focusLow ?? litLow ?? 60, litLow ?? focusLow ?? 60);
    const high = Math.max(focusHigh ?? litHigh ?? 60, litHigh ?? focusHigh ?? 60);
    const lo = keyFor(low);
    const hi = keyFor(high);
    if (!lo || !hi) return;
    const centre = ((lo.x + hi.x + hi.width) / 2) * keyWidth;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: Math.max(0, centre - el.clientWidth / 2), behavior: reduce ? "auto" : "smooth" });
  }, [view.mode, keyWidth, startKey, whitesShown, focusLow, focusHigh, litLow, litHigh]);

  // At the chosen key size the lit notes can be off-screen: bring them into view (free mode only;
  // the other two modes place the window themselves).
  useEffect(() => {
    const el = localScroll.current;
    if (!el || view.mode !== "free" || litLow === undefined || litHigh === undefined) return;
    const lo = keyFor(litLow);
    const hi = keyFor(litHigh);
    if (!lo || !hi) return;
    const left = lo.x * keyWidth;
    const right = (hi.x + hi.width) * keyWidth;
    const margin = keyWidth * 1.5;
    if (left - margin >= el.scrollLeft && right + margin <= el.scrollLeft + el.clientWidth) return;
    const wide = right - left + margin * 2 > el.clientWidth;
    const target = wide ? left - margin : (left + right) / 2 - el.clientWidth / 2;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: Math.max(0, target), behavior: reduce ? "auto" : "smooth" });
  }, [view.mode, keyWidth, litLow, litHigh]);

  // Guides by key: a fading trail where a hand was, a ring where it goes next.
  const guideAt = useMemo(() => {
    const m = new Map<number, { prev?: Hand; next?: Hand }>();
    for (const n of guides?.prev ?? []) m.set(n.midi, { ...m.get(n.midi), prev: n.hand });
    for (const n of guides?.next ?? []) m.set(n.midi, { ...m.get(n.midi), next: n.hand });
    return m;
  }, [guides]);
  const centreX = (midi: number): number => {
    const k = keyFor(midi);
    return k ? (k.x + k.width / 2) * keyWidth : 0;
  };
  const handColour = (h: Hand) => `rgb(var(--${h === "L" ? "c-left" : "c-right"}))`;
  const handAlpha = (h: Hand, a: number) => `rgb(var(--${h === "L" ? "c-left" : "c-right"}) / ${a})`;
  const lane = guides && (guides.moves.length > 0 || guides.holds.length > 0);
  const surface = useRef<HTMLDivElement | null>(null);
  const pointers = useRef(new Map<number, number>()); // pointerId -> sounding midi
  const [focused, setFocused] = useState(60);
  const spelling = overlay?.spelling;
  const marks = overlay?.marks;

  const midiAt = useCallback(
    (e: PointerEvent): { midi: number; y: number } | null => {
      const el = surface.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / keyWidth;
      const y = (e.clientY - rect.top) / rect.height;
      const midi = midiFromPoint(x, y);
      return midi === null ? null : { midi, y };
    },
    [keyWidth],
  );

  const velocityAt = (midi: number, y: number): number => velocityFromY(y, KEYS.find((k) => k.midi === midi)?.black ?? false);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const hit = midiAt(e);
    if (!hit) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, hit.midi);
    setFocused(hit.midi);
    onKeyDown(hit.midi, velocityAt(hit.midi, hit.y));
  };

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const current = pointers.current.get(e.pointerId);
    if (current === undefined) return;
    const hit = midiAt(e);
    if (!hit || hit.midi === current) return;
    // Sliding a finger or the mouse across keys plays each key in turn (a glissando).
    onKeyUp(current);
    pointers.current.set(e.pointerId, hit.midi);
    onKeyDown(hit.midi, velocityAt(hit.midi, hit.y));
  };

  const up = (e: PointerEvent<HTMLDivElement>) => {
    const current = pointers.current.get(e.pointerId);
    if (current === undefined) return;
    pointers.current.delete(e.pointerId);
    onKeyUp(current);
  };

  // If the component goes away mid-press, do not leave notes sounding.
  const upRef = useRef(onKeyUp);
  upRef.current = onKeyUp;
  useEffect(() => {
    const map = pointers.current;
    return () => {
      for (const midi of map.values()) upRef.current(midi);
      map.clear();
    };
  }, []);

  const keyDown = (e: KeyboardEvent<HTMLDivElement>, midi: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!e.repeat) onKeyDown(midi, 90);
      return;
    }
    const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    const next = Math.min(HIGHEST_MIDI, Math.max(LOWEST_MIDI, midi + (e.shiftKey ? step * 12 : step)));
    setFocused(next);
    requestAnimationFrame(() => surface.current?.querySelector<HTMLElement>(`[data-midi="${next}"]`)?.focus({ preventScroll: false }));
  };
  const keyUp = (e: KeyboardEvent<HTMLDivElement>, midi: number) => {
    if (e.key === "Enter" || e.key === " ") onKeyUp(midi);
  };

  const rendered = useMemo(() => {
    const list = [...KEYS].sort((a, b) => Number(a.black) - Number(b.black)); // black keys draw on top
    return list;
  }, []);

  const renderKey = (k: PianoKey) => {
    const mark = marks?.get(k.midi);
    const pressed = held.has(k.midi);
    const label = noteLabel(k.midi, { ...labels, spelling });
    // Lesson keys and two-hand voicings are drawn the plain way: filled in, with the note's name.
    const simple = mark !== undefined && (overlay?.simple === true || mark.hand !== undefined);
    const noteText = noteLabel(k.midi, { ...labels, mode: "names", spelling });
    const w = k.width * keyWidth;
    const h = k.black ? height * BLACK_HEIGHT : height;
    const dotSize = k.black ? Math.max(Math.min(10, w - 1), Math.min(20, w - 4)) : Math.max(Math.min(12, w - 1), Math.min(24, w - 8));
    const base = k.black ? "bg-key-black text-key-ink-black rounded-b-md shadow-md" : "bg-key-white text-key-ink rounded-b-lg border-x border-b border-line";
    const name = accessibleName(k.midi, { accidentals: labels.accidentals, spelling, middleC: labels.middleC });
    const describe = mark ? `, ${mark.role === "root" ? "root" : mark.role === "extra" ? "extra note" : "chord tone"} ${mark.label}${mark.bass ? ", bass" : ""}${mark.hand ? (mark.hand === "L" ? ", left hand" : ", right hand") : ""}` : "";
    return (
      <div
        key={k.midi}
        data-midi={k.midi}
        role="button"
        tabIndex={focused === k.midi ? 0 : -1}
        aria-pressed={pressed}
        aria-label={`${name}${describe}`}
        onKeyDown={(e) => keyDown(e, k.midi)}
        onKeyUp={(e) => keyUp(e, k.midi)}
        onFocus={() => setFocused(k.midi)}
        style={{ left: k.x * keyWidth, width: w, height: h, zIndex: k.black ? 2 : 1, filter: pressed ? (k.black ? "brightness(2.2)" : "brightness(0.86)") : undefined, transform: pressed ? "translateY(1px)" : undefined, transition: "filter 90ms ease-out, transform 90ms ease-out" }}
        className={`absolute top-0 select-none ${base} focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-accent`}
      >
        {simple && mark ? (
          <span
            aria-hidden
            style={{ opacity: k.black ? 1 : 0.92 }}
            className={`ks-pop pointer-events-none absolute inset-0 rounded-b-[inherit] ${mark.hand === "L" ? "bg-hand-left" : mark.hand === "R" ? "bg-hand-right" : "bg-dot"}`}
          />
        ) : null}
        {!mark && guideAt.get(k.midi)?.prev ? (
          <span
            aria-hidden
            className="ks-ghost pointer-events-none absolute inset-0 rounded-b-[inherit]"
            style={{ background: `linear-gradient(to top, ${handAlpha(guideAt.get(k.midi)!.prev!, 0.38)}, transparent 80%)`, boxShadow: `inset 0 -3px 0 ${handAlpha(guideAt.get(k.midi)!.prev!, 0.8)}` }}
          />
        ) : null}
        {!mark && guideAt.get(k.midi)?.next ? (
          <span
            aria-hidden
            className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border-2 border-dashed"
            style={{ width: dotSize, height: dotSize, borderColor: handColour(guideAt.get(k.midi)!.next!), opacity: 0.9 }}
          />
        ) : null}
        {simple && mark ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-1.5 flex justify-center">
            {w >= 14 ? (
              // One clear label: the note's name. The root is the dark one.
              <span className={`rounded-md px-1 py-0.5 ${w >= 30 ? "text-xs" : "text-[10px]"} font-bold leading-none shadow-sm ${mark.role === "root" ? "bg-key-ink text-key-white" : "bg-key-white text-key-ink"}`}>
                {noteText || mark.label}
              </span>
            ) : null}
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-x-0 bottom-1.5 flex flex-col items-center gap-1">
            {k.black && label ? <span className="text-[10px] font-semibold leading-none">{label}</span> : null}
            {mark ? <Dot mark={mark} size={dotSize} bass={mark.bass === true} /> : null}
            {!k.black && label ? <span className="text-[11px] font-semibold leading-none">{label}</span> : null}
          </div>
        )}
      </div>
    );
  };

  const strip = (
    <div
      ref={setScroll}
      // Octave stops: a swipe settles with a C at the left edge. Scrolling past the end does not
      // drag the whole page sideways.
      className={`${windowed ? "" : "snap-x snap-proximity"} overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-lg border border-line bg-key-black/90 [scrollbar-width:none] sm:[scrollbar-width:thin]`}
      role="group"
      aria-label="Piano keyboard, 88 keys from A0 to C8. Use the arrow keys to move between keys and Enter or Space to play."
    >
      {/* The swipe lane. The keys capture touches to play, so a finger cannot scroll over them;
          this strip above them scrolls the keyboard natively, and names each octave. */}
      <div aria-hidden style={{ width: WHITE_COUNT * keyWidth }} className={`relative select-none text-[10px] font-semibold text-muted ${lane ? (phone ? "h-10" : "h-12") : phone ? "h-6" : "h-7"}`}>
        {KEYS.filter((k) => k.pc === 0).map((k) => (
          // The text comes from CSS so it is decoration only: the keys below carry the real labels.
          <span
            key={k.midi}
            data-oct={noteLabel(k.midi, { ...labels, mode: "c" })}
            style={{ left: k.x * keyWidth }}
            className="absolute top-1 h-5 snap-start border-l border-white/15 pl-1.5 leading-5 after:content-[attr(data-oct)]"
          />
        ))}
        {lane ? (
          <svg className="pointer-events-none absolute inset-0" width={WHITE_COUNT * keyWidth} height={phone ? 40 : 48} fill="none">
            {(["L", "R"] as const).map((h) => (
              <marker key={h} id={`ks-arrow-${h}`} viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0 0 L8 4 L0 8 z" style={{ fill: handColour(h) }} />
              </marker>
            ))}
            {guides?.moves.map((m) => {
              const x1 = centreX(m.from);
              const x2 = centreX(m.to);
              const base = phone ? 38 : 46;
              const lift = Math.min(phone ? 26 : 34, 10 + Math.abs(x2 - x1) * 0.25);
              return (
                <path
                  key={`${m.hand}${m.from}-${m.to}`}
                  d={`M${x1} ${base} C${x1} ${base - lift} ${x2} ${base - lift} ${x2} ${base}`}
                  style={{ stroke: handColour(m.hand), filter: "brightness(1.35)" }}
                  strokeWidth="3"
                  strokeLinecap="round"
                  markerEnd={`url(#ks-arrow-${m.hand})`}
                />
              );
            })}
            {guides?.holds.map((n) => (
              <path key={`h${n.hand}${n.midi}`} d={`M${centreX(n.midi) - 7} ${phone ? 36 : 44} H${centreX(n.midi) + 7}`} style={{ stroke: handColour(n.hand), filter: "brightness(1.35)" }} strokeWidth="4" strokeLinecap="round" />
            ))}
          </svg>
        ) : null}
        {fitted ? <span className="sticky left-2 mt-1 inline-block rounded bg-white/10 px-1.5 leading-5 text-white/70">swipe here to move ↔</span> : null}
      </div>
      <div
        ref={surface}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={up}
        onContextMenu={(e) => e.preventDefault()}
        style={{ width: WHITE_COUNT * keyWidth, height, touchAction: "none" }}
        className="relative"
      >
        {rendered.map(renderKey)}
      </div>
    </div>
  );

  // A short key under the keys, only when the colours need explaining.
  const shown = marks ? [...marks.values()] : [];
  const hasLeft = shown.some((m) => m.hand === "L");
  const hasRight = shown.some((m) => m.hand === "R");
  const hasRoot = shown.some((m) => m.role === "root");
  const showLegend = shown.length > 0 && (overlay?.simple === true || hasLeft || hasRight);
  return (
    <div>
      {strip}
      {showLegend ? (
        <p aria-hidden className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          {hasLeft ? <span className="inline-flex items-center gap-1.5"><span className="inline-block size-3 rounded-sm bg-hand-left" />Left hand</span> : null}
          {hasRight ? <span className="inline-flex items-center gap-1.5"><span className="inline-block size-3 rounded-sm bg-hand-right" />Right hand</span> : null}
          {!hasLeft && !hasRight ? <span className="inline-flex items-center gap-1.5"><span className="inline-block size-3 rounded-sm bg-dot" />Keys to press</span> : null}
          {hasRoot ? <span className="inline-flex items-center gap-1.5"><span className="rounded bg-key-ink px-1 py-0.5 text-[10px] font-bold leading-none text-key-white">C</span>Root: the note the chord is named after</span> : null}
        </p>
      ) : null}
    </div>
  );
}
