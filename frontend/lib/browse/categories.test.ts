import { describe, expect, it } from "vitest";
import { LESSON_CATEGORIES, MOVEMENT_CATEGORIES, countBy, groupInto, lessonCategory, matchesQuery, movementCategory } from "./categories";

const lesson = (id: string, tags: string[], level = "advanced") => ({ id, level, tags });
const move = (name: string, tags: string[], ts = [4, 4]) => ({ name, tags, time_signature: ts });

describe("lesson categories", () => {
  it("puts Naija and vamping lessons together", () => {
    expect(lessonCategory(lesson("naija-highlife-basics-i-iv-v", ["highlife", "naija"]))).toBe("naija");
    expect(lessonCategory(lesson("vamping-salsa-tumbao-and-guajeo", ["vamping", "salsa", "latin"]))).toBe("naija");
  });
  it("keeps gospel lessons in gospel, and plain vamp tags out of Naija", () => {
    expect(lessonCategory(lesson("gospel-vamp-and-the-lift", ["gospel", "vamp"]))).toBe("gospel");
    expect(lessonCategory(lesson("jazz-alt-sharp-eleven-vamp", ["jazz", "vamps"]))).toBe("jazz");
  });
  it("keeps beginner basics under Foundations", () => {
    expect(lessonCategory(lesson("triads", ["triads", "chords"], "beginner"))).toBe("foundations");
    expect(lessonCategory(lesson("major-scale", ["scales", "keys"], "beginner"))).toBe("foundations");
  });
  it("sends voicings to Chords, cadences to Harmony, bebop to Jazz", () => {
    expect(lessonCategory(lesson("shell-voicings", ["voicings"]))).toBe("chords");
    expect(lessonCategory(lesson("cadences", ["cadences", "harmony"]))).toBe("harmony");
    expect(lessonCategory(lesson("bebop-scales", ["jazz", "bebop"]))).toBe("jazz");
  });
  it("never loses a lesson: every one lands in a listed category", () => {
    const ids = new Set(LESSON_CATEGORIES.map((c) => c.id));
    for (const tags of [[], ["zzz"], ["pop"], ["scales"]]) expect(ids.has(lessonCategory(lesson("x", tags)))).toBe(true);
  });
});

describe("progression categories", () => {
  it("recognises vamps, gospel, cadences, blues and odd meters", () => {
    expect(movementCategory(move("Dorian vamp", ["modal"]))).toBe("vamps");
    expect(movementCategory(move("I–IV–V", ["gospel", "worship"]))).toBe("gospel");
    expect(movementCategory(move("Jazz turnaround", ["jazz"]))).toBe("cadences");
    expect(movementCategory(move("Twelve bar", ["blues"]))).toBe("blues");
    expect(movementCategory(move("Slow six-eight", [], [6, 8]))).toBe("meters");
    expect(movementCategory(move("ii–V–I", ["jazz", "standards"]))).toBe("jazz");
  });
});

describe("grouping and searching", () => {
  it("groups in category order and drops empty ones", () => {
    const items = [lesson("a", ["jazz"]), lesson("b", ["gospel"]), lesson("c", ["jazz"])];
    const g = groupInto(items, LESSON_CATEGORIES, lessonCategory);
    expect(g.map((x) => x.category.id)).toEqual(["gospel", "jazz"]);
    expect(g[1]?.items.map((i) => i.id)).toEqual(["a", "c"]);
    expect(countBy(items, lessonCategory).get("jazz")).toBe(2);
  });
  it("matches every typed word, in any order, ignoring case", () => {
    expect(matchesQuery("Gospel walk-ups and runs", "RUNS gospel")).toBe(true);
    expect(matchesQuery("Gospel walk-ups and runs", "gospel jazz")).toBe(false);
    expect(matchesQuery("anything", "   ")).toBe(true);
  });
  it("lists a label and blurb for every category", () => {
    for (const c of [...LESSON_CATEGORIES, ...MOVEMENT_CATEGORIES]) expect(c.label && c.blurb).toBeTruthy();
  });
});
