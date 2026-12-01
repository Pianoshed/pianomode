/** What the free version opens, in words, for the screens. The API decides what actually opens
 *  (see the backend's free_tier module); keep these two in step. */
export const FREE_INCLUDES = [
  "The Interactive Piano: play, see chords, scales and notes on the keys",
  "The first lessons, with their practice questions",
  "A few starter progressions in their original key",
] as const;

export const FULL_ADDS = [
  "Every lesson and every progression, in any key and time signature",
  "Practice Room, MIDI Studio and Audio Analyzer",
  "Theory tools, and your Library to save your work",
] as const;
