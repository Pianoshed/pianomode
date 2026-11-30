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
