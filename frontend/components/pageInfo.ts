import type { Level } from "@/components/ui/Tags";

export type PageInfo = { level: Level; tags: string[]; tip?: string };

/** Difficulty, topic tags and first-step tip for each page header. The description itself comes from lib/nav. */
export const PAGE_INFO = {
  piano: {
    level: "beginner",
    tags: ["88 keys", "Chords", "Scales"],
    tip: "New to the piano? Find Middle C first, then choose a C major chord under Theory on the keys. Left-hand notes are blue and right-hand notes are amber.",
  },
  learn: {
    level: "beginner",
    tags: ["Guided path", "Playable examples"],
    tip: "Begin with the lesson marked Start here. You can revisit any lesson whenever you like.",
  },
  theory: {
    level: "beginner",
    tags: ["Scales", "Intervals", "Chords", "Harmony"],
    tip: "Short and often works best: a few minutes a day builds recognition faster than one long session.",
  },
  midi: {
    level: "intermediate",
    tags: ["Piano roll", "Chord analysis", "Hand split"],
    tip: "A MIDI file stores which notes to play, not recorded sound. Upload one, press Play, and watch the keys.",
  },
  audio: {
    level: "advanced",
    tags: ["Waveform", "Estimated chords", "Review and correct"],
  },
  practice: {
    level: "intermediate",
    tags: ["Loop", "Slow down"],
    tip: "Slow enough to play it cleanly is the right speed. Raise the tempo only once it feels easy.",
  },
  scores: {
    level: "advanced",
    tags: ["1,400+ scores", "Full version", "Export .mid"],
    tip: "Preview at 50% speed first. When a score feels right, download it or open it in the MIDI Studio to see each chord.",
  },
  progressions: {
    level: "beginner",
    tags: ["Voicings", "Both hands"],
  },
} satisfies Record<string, PageInfo>;
