/** How wide a white key is on a small screen. On a phone the full keyboard (52 white keys) cannot
 *  be shown, so the keys are sized to FILL the width exactly: a whole number of white keys, no
 *  half key cut off at the edge. On wider screens the learner's chosen key size is used. */

export const KEY_WIDTH_MIN = 22;
/** Below this width (px) the keyboard fits the screen instead of using the chosen key size. */
export const FIT_BELOW = 700;
/** White keys shown at once: C to the next C and a bit, on a portrait phone; two octaves on a
 *  wider phone or in landscape. */
export const FIT_KEYS_NARROW = 10;
export const FIT_KEYS_WIDE = 15;
const NARROW_BELOW = 440;

export function fitKeyWidth(containerWidth: number, preferred: number): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return preferred;
  if (containerWidth >= FIT_BELOW) return preferred;
  const keys = containerWidth < NARROW_BELOW ? FIT_KEYS_NARROW : FIT_KEYS_WIDE;
  return Math.max(KEY_WIDTH_MIN, Math.floor((containerWidth / keys) * 100) / 100);
}

/** True when the keys are being fitted to the screen (so a key-size slider has no effect). */
export const isFitted = (containerWidth: number): boolean => containerWidth > 0 && containerWidth < FIT_BELOW;

// ------------------------------------------------------------------ a window onto the keyboard

import { keyFor } from "./keys";

export type ViewSpan = { low: number; high: number };
/** Keys narrower than this are too small to play or read, so we follow the music instead. */
export const MIN_SPAN_KEY = 20;
export const MAX_SPAN_KEY = 84;

/** The white keys a span covers: where the first one starts (in white-key widths) and how many. */
export function whiteSpan(span: ViewSpan): { start: number; whites: number } {
  const lo = keyFor(span.low);
  const hi = keyFor(span.high);
  if (!lo || !hi) return { start: 0, whites: 52 };
  const start = Math.floor(lo.x);
  const end = Math.ceil(hi.x + hi.width);
  return { start, whites: Math.max(1, end - start) };
}

/** Three octaves of white keys (3 x 7). On a phone the lesson keyboards show at least this many, so
 *  the notes of both hands fit on screen with no swiping. */
export const THREE_OCTAVES = 21;

/** A window of at least `octaves` octaves that fills the width exactly, centred on `around` (the
 *  notes being taught). Keys are small on a phone, but every note of both hands is visible. */
export function octaveView(boxWidth: number, around: ViewSpan | null | undefined, octaves = 3): View {
  const wanted = octaves * 7;
  const base = whiteSpan(around ?? { low: 48, high: 72 });
  const whites = Math.min(52, Math.max(wanted, base.whites + 2));
  const centre = base.start + base.whites / 2;
  // The window is centred on the music and kept inside the 52 white keys.
  const raw = Math.round(centre - whites / 2);
  const start = Math.max(0, Math.min(52 - whites, raw));
  return { mode: "span", keyWidth: Math.max(8, Math.floor((boxWidth / whites) * 100) / 100), start, whites };
}

export type View =
  | { mode: "free"; keyWidth: number }
  | { mode: "span"; keyWidth: number; start: number; whites: number } // the whole range fits: no swiping
  | { mode: "follow"; keyWidth: number }; // too wide to fit: the window follows the music

/** Pick how the keyboard is shown. With a `span` (the notes of a progression) the keys are made as
 *  big as fits so all of them are visible at once, padded by `pad` white keys each side and never
 *  fewer than `minWhites`. If that would make the keys too small, a fixed comfortable size is used
 *  and the caller scrolls to follow the chord being played. */
export function chooseView(boxWidth: number, preferred: number, span: ViewSpan | null | undefined, pad = 1, minWhites = 9): View {
  if (!span || !(boxWidth > 0)) return { mode: "free", keyWidth: fitKeyWidth(boxWidth, preferred) };
  const base = whiteSpan(span);
  const whites = Math.max(minWhites, base.whites + pad * 2);
  const start = Math.max(0, Math.min(52 - whites, base.start - Math.floor((whites - base.whites) / 2)));
  const all = boxWidth / whites;
  if (all >= MIN_SPAN_KEY) return { mode: "span", keyWidth: Math.min(MAX_SPAN_KEY, Math.floor(all * 100) / 100), start, whites };
  // Too wide to show at once. A phone follows a small window; anything wider shows as many keys as
  // still read well (never fewer than 12), so both hands of one chord stay on screen together.
  const window = boxWidth < NARROW_BELOW ? 9 : Math.max(12, Math.min(whites, Math.floor(boxWidth / MIN_SPAN_KEY)));
  return { mode: "follow", keyWidth: Math.max(KEY_WIDTH_MIN, Math.floor((boxWidth / window) * 100) / 100) };
}

/** Never let the notes that are lit run off the edge. When the keys are drawn at the chosen size and
 *  the lit notes (both hands) are wider than the box, make the keys narrower so they all fit at once.
 *  Only the key size changes; the mode stays "free" so the keyboard can still be swiped. */
export function fitToLit(view: View, boxWidth: number, lit: ViewSpan | null | undefined, pad = 1): View {
  if (view.mode !== "free" || !lit || !(boxWidth > 0)) return view;
  const need = whiteSpan(lit).whites + pad * 2;
  if (need * view.keyWidth <= boxWidth) return view;
  return { mode: "free", keyWidth: Math.max(KEY_WIDTH_MIN, Math.floor((boxWidth / need) * 100) / 100) };
}
