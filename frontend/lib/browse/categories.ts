/** Sorting lessons and progressions into a few clear categories so a long list can be browsed and
 *  searched. Each item goes in exactly ONE category (the first rule that matches), so a count in a
 *  chip is the number of cards under that heading. Pure functions: no network, easy to test. */

export type Category<Id extends string = string> = { id: Id; label: string; blurb: string };

const norm = (s: string): string => s.toLowerCase().trim();
const hasAny = (tags: ReadonlySet<string>, words: readonly string[]): boolean => words.some((w) => tags.has(w));

// ------------------------------------------------------------------------------------ lessons

export type LessonCategoryId = "foundations" | "naija" | "gospel" | "chords" | "harmony" | "jazz" | "styles" | "other";

export const LESSON_CATEGORIES: readonly Category<LessonCategoryId>[] = [
  { id: "foundations", label: "Foundations", blurb: "Notes, scales, keys, intervals, triads and reading the keyboard." },
  { id: "naija", label: "Naija & Vamping", blurb: "Naija praise, highlife, afrobeats, amapiano, juju and vamping grooves." },
  { id: "gospel", label: "Gospel & Worship", blurb: "Gospel chords, runs, passing chords and worship playing." },
  { id: "chords", label: "Chords & Voicings", blurb: "Extensions, inversions, slash chords and how to place chords on the keys." },
  { id: "harmony", label: "Harmony & Progressions", blurb: "Cadences, turnarounds, modulation, voice leading and song forms." },
  { id: "jazz", label: "Jazz & Advanced Harmony", blurb: "Bebop, altered sounds, substitutions and Barry Harris ideas." },
  { id: "styles", label: "Other Styles", blurb: "Pop, blues, latin, neo-soul, classical, film and more." },
  { id: "other", label: "More", blurb: "Everything else." },
];

const FOUNDATION_TAGS = ["scales", "keys", "intervals", "triads", "sevenths", "roman numerals", "ear training", "circle of fifths", "meter", "transposition", "technique", "notes", "placement", "arpeggios", "modes"];
const NAIJA_TAGS = ["naija", "highlife", "afrobeats", "afrobeat", "afro-fusion", "amapiano", "juju", "fuji", "vamping"];
const GOSPEL_TAGS = ["gospel", "worship"];
const CHORD_TAGS = ["voicings", "chords", "extensions", "slash chords", "inversions", "quartal", "rootless", "planing", "left-hand", "comping", "accompaniment", "add9", "ninth", "bass", "bass lines", "pedal", "diminished", "altered"];
const HARMONY_TAGS = ["progressions", "cadences", "harmony", "modulation", "turnaround", "secondary dominants", "borrowed chords", "voice leading", "key change", "cycle", "form", "endings", "harmonization", "minor", "chromatic", "modal"];
const JAZZ_TAGS = ["jazz", "bebop", "barry harris", "substitution", "reharmonization", "improvisation", "arranging"];
const STYLE_TAGS = ["pop", "blues", "latin", "neo-soul", "classical", "film", "country", "folk", "ballad", "rock", "soul", "r&b", "waltz"];

type LessonLike = { id: string; level?: string; tags: readonly string[] };

export function lessonCategory(l: LessonLike): LessonCategoryId {
  const tags = new Set(l.tags.map(norm));
  if (hasAny(tags, NAIJA_TAGS) || /(^|-)(naija|vamping|highlife|afrobeats?|salsa)(-|$)/.test(l.id)) return "naija";
  if (hasAny(tags, GOSPEL_TAGS)) return "gospel";
  // Beginner basics come before the jazz/chord rules, so "triads" or "scales" are not buried.
  if (l.level === "beginner" && hasAny(tags, FOUNDATION_TAGS)) return "foundations";
  if (hasAny(tags, JAZZ_TAGS)) return "jazz";
  if (hasAny(tags, CHORD_TAGS)) return "chords";
  if (hasAny(tags, HARMONY_TAGS)) return "harmony";
  if (hasAny(tags, FOUNDATION_TAGS)) return "foundations";
  if (hasAny(tags, STYLE_TAGS)) return "styles";
  return "other";
}

// ---------------------------------------------------------------------------- progressions

export type MovementCategoryId = "vamps" | "gospel" | "cadences" | "jazz" | "pop" | "blues" | "latin" | "classical" | "meters" | "other";

export const MOVEMENT_CATEGORIES: readonly Category<MovementCategoryId>[] = [
  { id: "vamps", label: "Vamps & Grooves", blurb: "Short loops to repeat: Naija, highlife, afrobeats, praise and salsa." },
  { id: "gospel", label: "Gospel & Worship", blurb: "Gospel and worship progressions." },
  { id: "cadences", label: "Cadences & Turnarounds", blurb: "Endings, turnarounds and the ii–V–I family." },
  { id: "jazz", label: "Jazz & Standards", blurb: "Jazz, bebop, standards, altered and substitution sounds." },
  { id: "pop", label: "Pop, Rock & Soul", blurb: "Pop, rock, soul, R&B, neo-soul, country and folk." },
  { id: "blues", label: "Blues", blurb: "Twelve-bar and other blues shapes." },
  { id: "latin", label: "Latin & World", blurb: "Latin, bossa, flamenco and more." },
  { id: "classical", label: "Classical & Film", blurb: "Classical, baroque, film and cinematic progressions." },
  { id: "meters", label: "Other Time Signatures", blurb: "Waltz, 6/8, 12/8 and odd meters." },
  { id: "other", label: "More", blurb: "Everything else." },
];

type MovementLike = { name: string; tags: readonly string[]; time_signature: readonly number[] };

export function movementCategory(m: MovementLike): MovementCategoryId {
  const tags = new Set(m.tags.map(norm));
  const name = norm(m.name);
  const ts = m.time_signature.join("/");
  if (hasAny(tags, ["vamp", "naija", "highlife", "afrobeats", "salsa", "praise", "groove"]) || /vamp|tumbao|highlife|naija/.test(name)) return "vamps";
  if (hasAny(tags, ["gospel", "worship"])) return "gospel";
  if (hasAny(tags, ["turnaround", "cadence", "walk-up", "run"]) || /turnaround|cadence/.test(name)) return "cadences";
  if (hasAny(tags, ["jazz", "bebop", "standards", "barry-harris", "barry harris", "altered", "tritone-sub", "swing", "modal", "line-cliche", "inner-voice", "diminished", "lydian-dominant"])) return "jazz";
  if (hasAny(tags, ["blues"])) return "blues";
  if (hasAny(tags, ["latin", "bossa", "flamenco", "samba"])) return "latin";
  if (hasAny(tags, ["pop", "rock", "soul", "r&b", "neo-soul", "country", "folk", "ballad", "modern"])) return "pop";
  if (hasAny(tags, ["classical", "baroque", "film", "cinematic", "ragtime"])) return "classical";
  if (ts !== "4/4" && ts !== "") return "meters";
  return "other";
}

// ------------------------------------------------------------------------------- shared

/** Group items under their category, in the order the categories are listed, dropping empty ones. */
export function groupInto<T, Id extends string>(items: readonly T[], categories: readonly Category<Id>[], pick: (item: T) => Id): { category: Category<Id>; items: T[] }[] {
  const buckets = new Map<Id, T[]>();
  for (const it of items) {
    const id = pick(it);
    const list = buckets.get(id);
    if (list) list.push(it);
    else buckets.set(id, [it]);
  }
  return categories.flatMap((category) => {
    const list = buckets.get(category.id);
    return list && list.length ? [{ category, items: list }] : [];
  });
}

/** How many items each category holds, for the chips. */
export function countBy<T, Id extends string>(items: readonly T[], pick: (item: T) => Id): Map<Id, number> {
  const out = new Map<Id, number>();
  for (const it of items) out.set(pick(it), (out.get(pick(it)) ?? 0) + 1);
  return out;
}

/** True when every word the person typed appears in the text (case-insensitive, any order). */
export function matchesQuery(text: string, query: string): boolean {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = norm(text);
  return words.every((w) => hay.includes(w));
}
