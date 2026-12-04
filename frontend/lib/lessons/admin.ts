/** Typed calls and form helpers for writing lessons (educators and admins; the server enforces
 *  it). A lesson is text plus example *specifications*; the engine builds every note, so the form
 *  never asks an author to type notes for an example, only a chord symbol, a scale name, etc. */

import { type ApiResult, api } from "@/lib/api";
import type { ExampleType, LessonDetail, Level } from "@/lib/lessons/api";

export type AdminStatus = "draft" | "under_review" | "approved" | "published" | "archived";
export const LEVEL_OPTIONS: Level[] = ["beginner", "intermediate", "advanced", "expert"];

export type ExampleDef = { type: ExampleType; caption: string } & Record<string, unknown>;
export type LessonDef = {
  id: string;
  title: string;
  level: Level;
  summary: string;
  objectives: string[];
  prerequisites: string[];
  sections: { heading: string; body: string[]; examples: ExampleDef[] }[];
  practice: { kind: string; difficulty: Level; goal: number }[];
  movement_template: string | null;
  tags: string[];
};
export type AdminLesson = {
  id: string;
  lesson_id: string;
  title: string;
  level: Level;
  status: AdminStatus;
  revision: number;
  definition: Partial<LessonDef>;
  history: { revision: number; at: string; actor: string; action: string; note: string }[];
  allowed_transitions: AdminStatus[];
  published_at: string | null;
  updated_at: string;
};
export type AdminLessonSummary = { id: string; lesson_id: string; title: string; level: Level; status: AdminStatus; revision: number; updated_at: string };
export type LessonPreview = { lesson: LessonDetail; publishable: boolean; blockers: string[]; warnings: string[]; can_publish_now: boolean };

const ADMIN = "/api/v1/admin/lessons";
export const listAdminLessons = (): Promise<ApiResult<{ items: AdminLessonSummary[]; total: number }>> => api(ADMIN);
export const getAdminLesson = (id: string): Promise<ApiResult<AdminLesson>> => api(`${ADMIN}/${id}`);
export const createLesson = (body: LessonDef): Promise<ApiResult<AdminLesson>> => api(ADMIN, { method: "POST", body });
export const updateLesson = (id: string, body: LessonDef & { revision: number }): Promise<ApiResult<AdminLesson>> => api(`${ADMIN}/${id}`, { method: "PUT", body });
export const previewLessonDraft = (body: LessonDef): Promise<ApiResult<LessonPreview>> => api(`${ADMIN}/preview`, { method: "POST", body });
export const previewStoredLesson = (id: string): Promise<ApiResult<LessonPreview>> => api(`${ADMIN}/${id}/preview`);
export const setLessonStatus = (id: string, to: AdminStatus, note = ""): Promise<ApiResult<AdminLesson>> =>
  api(`${ADMIN}/${id}/status`, { method: "POST", body: { to, note } });

const LABEL: Record<string, string> = {
  "draft>under_review": "Submit for review",
  "under_review>draft": "Request changes",
  "under_review>approved": "Approve",
  "approved>draft": "Return to draft",
  "approved>published": "Publish",
  "published>approved": "Unpublish",
  "archived>draft": "Restore",
};
export const lessonTransitionLabel = (from: AdminStatus, to: AdminStatus): string => (to === "archived" ? "Archive" : (LABEL[`${from}>${to}`] ?? to));

// ---- form model: everything is text while editing, and parsed once on save ----

export type FieldDef = {
  key: string;
  label: string;
  hint: string;
  /** A fixed choice instead of free text; "" means "not set". */
  options?: { value: string; label: string }[];
  /** Shown only when this is true of the example's other fields. */
  help?: string;
};

/** Every groove the engine can play a looping example with, and the time signature each is
 *  written for (the engine refuses a mismatch, so choosing a groove also sets the meter). */
export const VAMPS: { id: string; meter: string; label: string }[] = [
  { id: "bass", meter: "4/4", label: "Bass note alone" },
  { id: "pad", meter: "4/4", label: "Pad: bass and held chord" },
  { id: "pulse", meter: "4/4", label: "Pulse: root and fifth, held chord" },
  { id: "root_octave", meter: "4/4", label: "Root and octave, chords on 2 and 4" },
  { id: "full", meter: "4/4", label: "Full: octaves in both hands" },
  { id: "praise", meter: "4/4", label: "Praise" },
  { id: "drive", meter: "4/4", label: "Drive: off-beat chords" },
  { id: "montuno", meter: "4/4", label: "Montuno (3-2 clave)" },
  { id: "funk", meter: "4/4", label: "Funk" },
  { id: "laidback", meter: "4/4", label: "Laid back" },
  { id: "bossa", meter: "4/4", label: "Bossa" },
  { id: "highlife", meter: "4/4", label: "Highlife" },
  { id: "afrobeats", meter: "4/4", label: "Afrobeats" },
  { id: "afrobeat_fela", meter: "4/4", label: "Afrobeat (Fela)" },
  { id: "amapiano", meter: "4/4", label: "Amapiano" },
  { id: "shout", meter: "4/4", label: "Shout" },
  { id: "rolling", meter: "6/8", label: "Rolling 6/8" },
  { id: "lift68", meter: "6/8", label: "Worship lift 6/8" },
  { id: "rolling12", meter: "12/8", label: "Rolling 12/8" },
  { id: "shuffle", meter: "12/8", label: "Shuffle 12/8" },
  { id: "juju", meter: "12/8", label: "Juju 12/8" },
  { id: "walking", meter: "4/4", label: "Walking bass, chords on 2 and 4" },
  { id: "stride", meter: "4/4", label: "Stride: bass note, then a small left-hand chord" },
  { id: "broken_left", meter: "4/4", label: "Flowing broken left hand" },
  { id: "ballad_tenths", meter: "4/4", label: "Ballad: wide tenths in the left hand" },
  { id: "flow68", meter: "6/8", label: "Flowing 6/8 left-hand arpeggio" },
];
export const METERS = ["2/4", "3/4", "4/4", "5/4", "6/8", "7/8", "9/8", "12/8"];
export const PATTERNS = ["block", "up", "down", "up_down", "down_up", "alberti", "one_five_three"];
export const RECIPES = ["close", "drop2", "drop3", "drop2and4", "quartal", "rootless_a", "rootless_b"];
const opts = (xs: string[], none?: string) => [...(none === undefined ? [] : [{ value: "", label: none }]), ...xs.map((x) => ({ value: x, label: x }))];

const CHORD_COMMON: FieldDef[] = [
  { key: "octave", label: "Octave (1-6)", hint: "4" },
  { key: "tempo", label: "Tempo (BPM, optional)", hint: "90" },
];
/** Sound settings for a row of chords. A groove (vamp) replaces the arpeggio pattern. */
const SOUND: FieldDef[] = [
  { key: "time_signature", label: "Time signature", hint: "4/4", options: opts(METERS, "None: just hold each chord") },
  { key: "vamp", label: "Groove (left hand and right hand figure)", hint: "", options: [{ value: "", label: "Plain comping for the meter" }, ...VAMPS.map((v) => ({ value: v.id, label: `${v.label} (${v.meter})` }))], help: "Needs a time signature. Choosing a groove sets the time signature it is written for." },
  { key: "pattern", label: "Arpeggio pattern (not with a groove)", hint: "", options: opts(PATTERNS, "Chords together") },
  { key: "bars", label: "Bars per chord (optional)", hint: "1" },
  { key: "loop", label: "Start with Repeat on", hint: "", options: [{ value: "", label: "No" }, { value: "true", label: "Yes, it is a loop" }] },
  { key: "lead", label: "Voice-lead the chords", hint: "", options: [{ value: "", label: "No: every chord in root position" }, { value: "true", label: "Yes: each chord is the nearest inversion" }], help: "Smooth hand movement, the way it is really played." },
];

/** The fields each example type needs, with a hint. The engine validates the values. */
export const EXAMPLE_FIELDS: Record<ExampleType, FieldDef[]> = {
  chord: [{ key: "symbol", label: "Chord", hint: "Cmaj7" }, ...CHORD_COMMON, { key: "pattern", label: "Arpeggio pattern", hint: "", options: opts(PATTERNS, "Chords together") }],
  scale: [
    { key: "root", label: "Starting note", hint: "C" },
    { key: "scale", label: "Scale id", hint: "major" },
    { key: "octave", label: "Octave (1-6)", hint: "4" },
  ],
  interval: [
    { key: "lower", label: "Lower note", hint: "C4" },
    { key: "upper", label: "Upper note", hint: "G4" },
  ],
  sequence: [
    { key: "chords", label: "Progression (chords, space separated)", hint: "Dm7 G7 Cmaj7 Cmaj7" },
    { key: "key", label: "Key for Roman numerals (optional)", hint: "C major" },
    ...CHORD_COMMON,
    ...SOUND,
  ],
  voicing: [
    { key: "chords", label: "Chords (space separated)", hint: "Dm7 G7 Cmaj7" },
    { key: "recipe", label: "Voicing", hint: "", options: opts(RECIPES) },
    { key: "octave", label: "Octave (1-6)", hint: "3" },
    { key: "tempo", label: "Tempo (BPM, optional)", hint: "90" },
    { key: "time_signature", label: "Time signature", hint: "4/4", options: opts(METERS, "None: just hold each chord") },
    { key: "loop", label: "Start with Repeat on", hint: "", options: [{ value: "", label: "No" }, { value: "true", label: "Yes, it is a loop" }] },
  ],
  // The notes come from an uploaded .mid file (see midiClip.ts); only the sound settings are typed.
  midi: [
    { key: "tempo", label: "Tempo (BPM)", hint: "100" },
    { key: "time_signature", label: "Time signature", hint: "4/4", options: opts(METERS) },
    { key: "loop", label: "Start with Repeat on", hint: "", options: [{ value: "", label: "No" }, { value: "true", label: "Yes, it is a loop" }] },
  ],
};
/** The fields that hold a number, a yes, or a list of numbers when saved. */
const NUMBER_KEYS = new Set(["octave", "tempo", "bars", "cycles", "count"]);
const BOOL_KEYS = new Set(["loop", "lead"]);
const NUMBER_LIST_KEYS = new Set(["notes"]);

/** "3/4" -> [3, 4]; anything else is left for the engine to refuse. */
export const parseMeter = (raw: string): [number, number] | string => {
  const m = /^(\d{1,2})\s*\/\s*(\d{1,2})$/.exec(raw.trim());
  return m ? [Number(m[1]), Number(m[2])] : raw;
};
/** The meter a groove is written for, so picking one can set the time signature to match. */
export const meterOfVamp = (id: string): string | null => VAMPS.find((v) => v.id === id)?.meter ?? null;

export type ExampleForm = { type: ExampleType; caption: string; fields: Record<string, string> };
export type LessonForm = {
  id: string; title: string; level: Level; summary: string; objectives: string; prerequisites: string; tags: string;
  movement_template: string;
  sections: { heading: string; body: string; examples: ExampleForm[] }[];
  practice: { kind: string; difficulty: Level; goal: string }[];
};

export const emptyExample = (type: ExampleType = "chord"): ExampleForm => ({ type, caption: "", fields: {} });
export const emptyForm = (): LessonForm => ({
  id: "", title: "", level: "beginner", summary: "", objectives: "", prerequisites: "", tags: "", movement_template: "",
  sections: [{ heading: "", body: "", examples: [] }],
  practice: [{ kind: "", difficulty: "beginner", goal: "3" }],
});

const lines = (text: string): string[] => text.split("\n").map((l) => l.trim()).filter(Boolean);
/** Paragraphs are separated by a blank line. */
export const paragraphs = (text: string): string[] => text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
export const words = (text: string): string[] => text.split(/[\s,;]+/).map((w) => w.trim()).filter(Boolean);

function exampleDef(e: ExampleForm): ExampleDef {
  const out: ExampleDef = { type: e.type, caption: e.caption.trim() };
  const keys = [...EXAMPLE_FIELDS[e.type].map((f) => f.key), ...(e.type === "midi" ? ["notes"] : [])];
  for (const key of keys) {
    const raw = (e.fields[key] ?? "").trim();
    if (!raw) continue;
    if (key === "chords") out[key] = words(raw);
    else if (key === "time_signature") out[key] = parseMeter(raw);
    else if (BOOL_KEYS.has(key)) out[key] = raw === "true";
    else if (NUMBER_LIST_KEYS.has(key)) out[key] = words(raw).map(Number);
    else if (NUMBER_KEYS.has(key)) out[key] = Number.isFinite(Number(raw)) ? Number(raw) : raw; // the engine rejects a non-number
    else out[key] = raw;
  }
  return out;
}

export function definitionFromForm(f: LessonForm): LessonDef {
  return {
    id: f.id.trim(),
    title: f.title.trim(),
    level: f.level,
    summary: f.summary.trim(),
    objectives: lines(f.objectives),
    prerequisites: words(f.prerequisites),
    sections: f.sections.map((s) => ({ heading: s.heading.trim(), body: paragraphs(s.body), examples: s.examples.map(exampleDef) })),
    practice: f.practice.map((p) => ({ kind: p.kind.trim(), difficulty: p.difficulty, goal: Number(p.goal) })),
    movement_template: f.movement_template.trim() || null,
    tags: words(f.tags),
  };
}

export function formFromDefinition(d: Partial<LessonDef>): LessonForm {
  const sections = (d.sections ?? []).map((s) => ({
    heading: s.heading,
    body: s.body.join("\n\n"),
    examples: (s.examples ?? []).map((e): ExampleForm => {
      const fields: Record<string, string> = {};
      for (const key of [...EXAMPLE_FIELDS[e.type].map((f) => f.key), ...(e.type === "midi" ? ["notes"] : [])]) {
        const v = e[key];
        if (v === undefined || v === null) continue;
        fields[key] = key === "time_signature" && Array.isArray(v) ? v.join("/") : Array.isArray(v) ? v.join(" ") : String(v);
      }
      return { type: e.type, caption: e.caption, fields };
    }),
  }));
  const practice = (d.practice ?? []).map((p) => ({ kind: p.kind, difficulty: p.difficulty, goal: String(p.goal) }));
  const blank = emptyForm();
  return {
    id: d.id ?? "",
    title: d.title ?? "",
    level: d.level ?? "beginner",
    summary: d.summary ?? "",
    objectives: (d.objectives ?? []).join("\n"),
    prerequisites: (d.prerequisites ?? []).join(" "),
    tags: (d.tags ?? []).join(" "),
    movement_template: d.movement_template ?? "",
    sections: sections.length ? sections : blank.sections,
    practice: practice.length ? practice : blank.practice,
  };
}
