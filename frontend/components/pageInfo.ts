import type { Level } from "@/components/ui/Tags";

export type PageInfo = { level: Level; tags: string[]; description: string; tip?: string };

/** Descriptions, difficulty and first-step tips shown in each page header. */
export const PAGE_INFO = {
  piano: {
    level: "beginner",
    tags: ["88 keys", "Chords", "Scales"],
    description:
      "A full 88-key keyboard with chord, scale and note recognition. Play with your mouse, computer keys or a connected MIDI piano, and see every note labelled and marked by hand.",
    tip: "New to the piano? Find Middle C first, then choose a C major chord under Theory on the keys. Left-hand notes are blue and right-hand notes are amber.",
  },
  learn: {
    level: "beginner",
    tags: ["Guided path", "Playable examples"],
    description:
      "A structured path from first notes to chord progressions. Every lesson has playable examples and practice goals, and your progress is saved.",
    tip: "Begin with the lesson marked Start here. You can revisit any lesson whenever you like.",
  },
  theory: {
    level: "beginner",
    tags: ["Exercises", "Instant feedback"],
    description: "Practise recognising the building blocks of music, with immediate feedback on each answer.",
    tip: "Short and often works best: a few minutes a day builds recognition faster than one long session.",
  },
  midi: {
    level: "intermediate",
    tags: ["Piano roll", "Chord analysis", "Hand split"],
    description:
      "Import a MIDI file to see its notes on a piano roll, detect chords and key, assign left and right hands, and export your corrections.",
    tip: "A MIDI file stores which notes to play, not recorded sound. Upload one, press Play, and watch the keys.",
  },
  audio: {
    level: "advanced",
    tags: ["Waveform", "Pitch detection"],
    description: "Analyse a recording to see its waveform and the notes and chords Keystudy detects, along with the alternatives it considered.",
  },
  practice: {
    level: "intermediate",
    tags: ["Feedback", "History"],
    description: "Practise passages with feedback on what you played, and review your history to see how you are improving.",
  },
  progressions: {
    level: "beginner",
    tags: ["Chord progressions", "Listen and follow"],
    description: "Browse chord progressions, hear them played, and follow along on the keyboard.",
  },
} satisfies Record<string, PageInfo>;
