import type { CSSProperties } from "react";

/** Chord names and accidentals that drift up behind the hero, slowly and faintly. Pure CSS, decorative
 *  (hidden from screen readers), and still under reduced motion. Positions are fixed, not random, so
 *  server and browser render the same thing. */
const ITEMS: { t: string; x: number; d: number; delay: number; size: number; dx: number; r: number; o: number }[] = [
  { t: "C", x: 4, d: 15, delay: 0, size: 2.4, dx: 10, r: -6, o: 0.22 },
  { t: "♯", x: 13, d: 12, delay: 3, size: 3.2, dx: -8, r: 8, o: 0.28 },
  { t: "Am7", x: 22, d: 17, delay: 6, size: 1.8, dx: 14, r: 4, o: 0.2 },
  { t: "♭", x: 31, d: 13, delay: 1.5, size: 3, dx: 6, r: -10, o: 0.26 },
  { t: "Fmaj7", x: 40, d: 18, delay: 8, size: 1.6, dx: -12, r: 5, o: 0.18 },
  { t: "G", x: 48, d: 14, delay: 4.5, size: 2.6, dx: 8, r: -4, o: 0.22 },
  { t: "F♯m", x: 57, d: 16, delay: 10, size: 2, dx: -10, r: 6, o: 0.2 },
  { t: "♮", x: 65, d: 12, delay: 2, size: 2.8, dx: 12, r: -8, o: 0.24 },
  { t: "D7", x: 72, d: 15, delay: 7, size: 2.2, dx: -6, r: 3, o: 0.2 },
  { t: "B♭", x: 80, d: 17, delay: 5, size: 2.4, dx: 10, r: -5, o: 0.22 },
  { t: "♯", x: 87, d: 13, delay: 9, size: 2.6, dx: -10, r: 9, o: 0.26 },
  { t: "Em", x: 93, d: 16, delay: 0.8, size: 2, dx: 6, r: -3, o: 0.2 },
  { t: "C♯dim", x: 52, d: 19, delay: 12, size: 1.5, dx: 8, r: 4, o: 0.16 },
  { t: "E♭", x: 17, d: 18, delay: 11, size: 2, dx: -6, r: -6, o: 0.18 },
];

export function ChordFloat() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {ITEMS.map((i, n) => (
        <span
          key={n}
          className="ks-float bottom-0 select-none font-bold text-muted"
          style={
            {
              left: `${i.x}%`,
              fontSize: `${i.size}rem`,
              "--d": `${i.d}s`,
              "--delay": `${i.delay}s`,
              "--dx": `${i.dx}px`,
              "--r": `${i.r}deg`,
              "--o": i.o,
            } as CSSProperties
          }
        >
          {i.t}
        </span>
      ))}
    </div>
  );
}
