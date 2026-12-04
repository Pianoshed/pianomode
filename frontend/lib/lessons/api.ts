/** Typed calls to the lessons API. Lesson text is authored; every note, numeral and playback
 *  step in the examples is built by the theory engine on the server. */

import { type ApiResult, api } from "@/lib/api";

export type Level = "beginner" | "intermediate" | "advanced" | "expert";
export type LessonStatus = "not_started" | "in_progress" | "practised";
export type ExampleType = "chord" | "scale" | "interval" | "sequence" | "voicing" | "midi";

/** `left` and `right` are subsets of `midi` (spelled in `left_notes` / `right_notes`). They are optional
 *  so an older API response, which has no hand data, still type-checks and draws. */
export type ExampleItem = {
  label: string;
  notes: string[];
  midi: number[];
  detail: string | null;
  left?: number[];
  right?: number[];
  left_notes?: string[];
  right_notes?: string[];
  /** The engine voiced this chord for two hands (bass low, colour notes wide on top). */
  two_hand?: boolean;
};
export type PlayStep = {
  notes: number[];
  start: number;
  duration: number;
  item: number;
  bar?: number | null;
  count?: number | null;
  /** Which of `notes` each hand plays at this step. */
  left?: number[];
  right?: number[];
};
/** Set when the lesson gives an example a time signature: the bar, the click, how it is counted. */
export type ExampleMeter = {
  time_signature: number[];
  bar_beats: number;
  total_beats: number;
  bars: number;
  click: { at: number; accent: boolean }[]; // the clicks of ONE bar, repeated for every bar
  counting: string[];
  felt_beat: number;
  felt_name: string;
  compound: boolean;
  groups: number[];
  loop: boolean;
};
export type CompEvent = { midi: number; hand: "L" | "R"; start_beat: number; duration_beats: number; chord_index: number; velocity: number };
export type Example = {
  type: ExampleType;
  caption: string;
  items: ExampleItem[];
  play: PlayStep[];
  tempo: number;
  meter?: ExampleMeter | null;
  comping?: CompEvent[];
};
export type Section = { heading: string; body: string[]; examples: Example[] };
export type Goal = {
  kind: string;
  title: string;
  difficulty: string;
  goal: number;
  correct: number;
  attempted: boolean;
  met: boolean;
  ear_training: boolean;
};
export type LessonLink = { id: string; title: string; status: LessonStatus };
export type LessonSummary = {
  id: string;
  title: string;
  level: Level;
  summary: string;
  tags: string[];
  prerequisites: string[];
  unmet_prerequisites: string[];
  status: LessonStatus;
  goals_met: number;
  goals_total: number;
  /** Free version: listed, but only the first few lessons open. */
  locked?: boolean;
};
export type LessonList = { items: LessonSummary[]; note: string };
export type LessonDetail = {
  id: string;
  title: string;
  level: Level;
  summary: string;
  revision: number;
  tags: string[];
  objectives: string[];
  sections: Section[];
  practice: Goal[];
  status: LessonStatus;
  prerequisites: LessonLink[];
  next: LessonLink[];
  movement_slug: string | null;
};

export const listLessons = (): Promise<ApiResult<LessonList>> => api("/api/v1/lessons");
export const getLesson = (id: string): Promise<ApiResult<LessonDetail>> => api(`/api/v1/lessons/${encodeURIComponent(id)}`);
