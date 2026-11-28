/** Judging what a learner plays against one item of a lesson example (a chord, a scale note, an
 *  interval). Pure functions: no browser, no audio. Matching is by pitch class, so the right
 *  notes count in any octave. That suits a 49 or 61 key keyboard whose range differs from the
 *  octave the screen shows. */

export type AttemptState = "waiting" | "partial" | "correct" | "wrong";

export type Attempt = {
  state: AttemptState;
  /** Pitch classes (0-11) of the target that are not being held yet. */
  missing: number[];
  /** Pitch classes being held that are not part of the target. */
  extra: number[];
};

const pcOf = (midi: number): number => ((midi % 12) + 12) % 12;
const pcSet = (notes: readonly number[]): Set<number> => new Set(notes.map(pcOf));

/**
 * - waiting: nothing is held.
 * - wrong: at least one held note is not in the target.
 * - partial: everything held belongs to the target, but some of it is still missing.
 * - correct: exactly the target's notes are held, together.
 */
export function judgeItem(target: readonly number[], held: readonly number[]): Attempt {
  const want = pcSet(target);
  const have = pcSet(held);
  const missing = [...want].filter((pc) => !have.has(pc)).sort((a, b) => a - b);
  const extra = [...have].filter((pc) => !want.has(pc)).sort((a, b) => a - b);
  if (have.size === 0) return { state: "waiting", missing, extra };
  if (extra.length > 0) return { state: "wrong", missing, extra };
  if (missing.length > 0) return { state: "partial", missing, extra };
  return { state: "correct", missing, extra };
}

/** One line for the learner (read aloud by a screen reader), from the attempt. */
export function feedbackText(a: Attempt | null, notesInTarget: number): string {
  if (!a || a.state === "waiting") return notesInTarget > 1 ? "Play all the marked keys together, in any octave." : "Play the marked key, in any octave.";
  if (a.state === "correct") return "Correct. Let go to move on.";
  if (a.state === "wrong") return "One of those notes is not in this one. Let go and try again.";
  return a.missing.length === 1 ? "Nearly there: one more note." : `Keep going: ${a.missing.length} more notes.`;
}
