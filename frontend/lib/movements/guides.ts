/** Teaching guides for a progression on the keyboard: where each hand just was, where it goes
 *  next, and which notes move (an arrow) or stay (a hold). Pure: the keyboard only draws them. */

import type { Step } from "./api";
import type { Hands } from "./playback";

export type Hand = "L" | "R";
export type GuideNote = { midi: number; hand: Hand };
export type GuideMove = { from: number; to: number; hand: Hand };
export type Guides = {
  prev: GuideNote[]; // played just before, and not held into this chord: shown as a fading trail
  next: GuideNote[]; // coming up, not already sounding: shown as a ring
  moves: GuideMove[]; // this hand's note travels from `from` to `to`: shown as an arrow
  holds: GuideNote[]; // a note both chords share: stays down
};

const notesOf = (s: Step | null | undefined, hand: Hand): number[] =>
  s ? [...(hand === "L" ? s.left : s.right)].sort((a, b) => a - b) : [];
const handsOn = (hands: Hands): Hand[] => (["L", "R"] as const).filter((h) => hands[h]);

/** Pair each new note with the old one it is closest to, each used once, so an arrow shows how a
 *  voice moves (C-E-G to B-D-G: C->B, E->D, G holds). Notes left over get no arrow. */
export function pairMoves(from: readonly number[], to: readonly number[]): { moves: [number, number][]; holds: number[] } {
  const holds = from.filter((n) => to.includes(n));
  const a = from.filter((n) => !to.includes(n));
  const b = to.filter((n) => !from.includes(n));
  const used = new Set<number>();
  const moves: [number, number][] = [];
  // Closest pairs first, so a far note cannot steal a near one's partner.
  const options = a.flatMap((x) => b.map((y) => [x, y, Math.abs(x - y)] as const)).sort((p, q) => p[2] - q[2] || p[0] - q[0]);
  const taken = new Set<number>();
  for (const [x, y] of options) {
    if (used.has(x) || taken.has(y)) continue;
    used.add(x);
    taken.add(y);
    moves.push([x, y]);
  }
  return { moves: moves.sort((p, q) => p[0] - q[0]), holds };
}

export function guidesFor(prev: Step | null, cur: Step, next: Step | null, hands: Hands): Guides {
  const g: Guides = { prev: [], next: [], moves: [], holds: [] };
  for (const hand of handsOn(hands)) {
    const now = notesOf(cur, hand);
    const before = notesOf(prev, hand);
    const after = notesOf(next, hand);
    for (const n of before) if (!now.includes(n)) g.prev.push({ midi: n, hand });
    for (const n of after) if (!now.includes(n)) g.next.push({ midi: n, hand });
    if (prev) {
      const { moves, holds } = pairMoves(before, now);
      for (const [from, to] of moves) g.moves.push({ from, to, hand });
      for (const n of holds) g.holds.push({ midi: n, hand });
    }
  }
  return g;
}

export type Span = { low: number; high: number };

const spanOf = (steps: readonly (Step | null | undefined)[], hands: Hands): Span | null => {
  let low = Infinity;
  let high = -Infinity;
  for (const s of steps) {
    if (!s) continue;
    for (const hand of handsOn(hands)) {
      for (const n of hand === "L" ? s.left : s.right) {
        low = Math.min(low, n);
        high = Math.max(high, n);
      }
    }
  }
  return Number.isFinite(low) ? { low, high } : null;
};

/** The lowest and highest note of the whole progression, for the hands in use. */
export const progressionSpan = (steps: readonly Step[], hands: Hands): Span | null => spanOf(steps, hands);
/** The range around the chord now sounding: the one before, this one, and the one after. */
export const focusSpan = (prev: Step | null, cur: Step | null, next: Step | null, hands: Hands): Span | null => spanOf([prev, cur, next], hands);
