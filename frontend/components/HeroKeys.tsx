"use client";

import { useEffect, useState } from "react";

const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];
const BLACK_AFTER: Record<number, number> = { 0: 1, 1: 3, 3: 6, 4: 8, 5: 10 };

/** Chords the hero plays through. `pcs` are pitch classes (0 = C), so every octave lights the same notes. */
const CHORDS = [
  { name: "C", full: "C major", pcs: [0, 4, 7], notes: "C · E · G" },
  { name: "Am", full: "A minor", pcs: [9, 0, 4], notes: "A · C · E" },
  { name: "F", full: "F major", pcs: [5, 9, 0], notes: "F · A · C" },
  { name: "G", full: "G major", pcs: [7, 11, 2], notes: "G · B · D" },
  { name: "B♭", full: "B flat major", pcs: [10, 2, 5], notes: "B♭ · D · F" },
  { name: "F♯m", full: "F sharp minor", pcs: [6, 9, 1], notes: "F♯ · A · C♯" },
] as const;

const STEP_MS = 2600;
const FADE = "fill 520ms cubic-bezier(0.4, 0, 0.2, 1), stroke 520ms cubic-bezier(0.4, 0, 0.2, 1)";

/** Landing-page keyboard that moves through a short chord progression: the keys of each chord light up
 *  in gold, the chord name and its notes change underneath. Reduced motion keeps the first chord still. */
export function HeroKeys({ octaves = 3 }: { octaves?: number }) {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setI((n) => (n + 1) % CHORDS.length);
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, []);

  const chord = CHORDS[i] as (typeof CHORDS)[number];
  const whiteCount = octaves * 7;
  const w = 100 / whiteCount;
  const lit = (pc: number) => (chord.pcs as readonly number[]).includes(pc);

  const keys = [];
  for (let n = 0; n < whiteCount; n++) {
    const on = lit(WHITE_PCS[n % 7] as number);
    keys.push(
      <rect
        key={`w${n}`}
        x={n * w + 0.3}
        y={0}
        width={w - 0.6}
        height={100}
        rx={2}
        strokeWidth={0.6}
        className={`ks-key-in ${on ? "fill-gold stroke-gold" : "fill-surface stroke-line"}`}
        style={{ transition: FADE, animationDelay: `${Math.round(n * 45)}ms` }}
      />,
    );
  }
  for (let n = 0; n < whiteCount; n++) {
    const pc = BLACK_AFTER[n % 7];
    if (pc === undefined) continue;
    keys.push(
      <rect
        key={`b${n}`}
        x={(n + 1) * w - w * 0.3}
        y={0}
        width={w * 0.6}
        height={62}
        rx={1.5}
        className={`ks-key-in ${lit(pc) ? "fill-gold" : "fill-fg"}`}
        style={{ transition: FADE, animationDelay: `${Math.round(300 + n * 45)}ms` }}
      />,
    );
  }

  return (
    <figure className="pb-4">
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false" className="h-40 w-full sm:h-56">
        {keys}
      </svg>
      <figcaption className="mt-4 flex flex-wrap items-baseline gap-x-6 gap-y-2">
        <span className="sr-only">Animated keyboard showing the chords C, A minor, F, G, B flat and F sharp minor.</span>
        <span aria-hidden key={i} className="ks-chord-swap inline-flex items-baseline gap-4">
          <span className="min-w-[3ch] text-4xl font-extrabold tracking-tight sm:text-5xl">{chord.name}</span>
          <span className="text-sm text-muted">
            <span className="font-semibold text-fg">{chord.full}</span>
            <span className="ml-3">{chord.notes}</span>
          </span>
        </span>
        <span className="inline-flex items-center gap-2 text-sm text-muted"><span aria-hidden className="h-2.5 w-2.5 rounded-full bg-gold" />Keys to press</span>
      </figcaption>
    </figure>
  );
}
