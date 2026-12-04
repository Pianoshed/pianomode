"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CategoryChips } from "@/components/browse/CategoryChips";
import { CategoryGroups } from "@/components/browse/CategoryGroups";
import { SearchField } from "@/components/browse/SearchField";
import { selectClass } from "@/components/piano/shared";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { PianoLoader } from "@/components/ui/PianoLoader";
import { Skeleton } from "@/components/ui/Skeleton";
import { LevelTag, StartHereTag, levelBlurb, levelFrom } from "@/components/ui/Tags";
import { buttonStyles } from "@/components/ui/button";
import { failureText } from "@/lib/api";
import { type LessonList as Data, listLessons } from "@/lib/lessons/api";
import { LESSON_CATEGORIES, type LessonCategoryId, countBy, groupInto, lessonCategory, matchesQuery } from "@/lib/browse/categories";
import { LEVEL_LABEL, LEVEL_ORDER, groupByLevel, suggestNext, summaryCounts } from "@/lib/lessons/lesson";
import type { Level, LessonSummary } from "@/lib/lessons/api";
import { StatusBadge } from "./LessonView";

export function LessonList() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<LessonCategoryId | "all">("all");
  const [level, setLevel] = useState<Level | "all">("all");
  const [view, setView] = useState<"category" | "level">("category");

  useEffect(() => {
    let cancelled = false;
    void listLessons().then((r) => {
      if (cancelled) return;
      if (r.ok) setData(r.data);
      else setError(failureText(r));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const items = data?.items ?? [];
  // Search first, so the category counts always match what a search finds.
  const searched = useMemo(() => items.filter((l) => matchesQuery(`${l.title} ${l.summary} ${l.tags.join(" ")}`, q)), [items, q]);
  const levelled = useMemo(() => (level === "all" ? searched : searched.filter((l) => l.level === level)), [searched, level]);
  const counts = useMemo(() => countBy(levelled, lessonCategory), [levelled]);
  const shown = useMemo(() => (category === "all" ? levelled : levelled.filter((l) => lessonCategory(l) === category)), [levelled, category]);
  const groups = useMemo(() => {
    const ordered = [...shown].sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));
    return groupInto(ordered, LESSON_CATEGORIES, lessonCategory);
  }, [shown]);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <div className="space-y-5" aria-busy="true"><PianoLoader label="Loading lessons" /><Skeleton className="h-24" /><Skeleton className="h-48" /></div>;

  const next = suggestNext(data.items);
  const { practised, total } = summaryCounts(data.items);
  const title = new Map(data.items.map((i) => [i.id, i.title]));
  const searching = q.trim() !== "" || category !== "all" || level !== "all";
  const clear = () => {
    setQ("");
    setCategory("all");
    setLevel("all");
  };

  const card = (l: LessonSummary) => {
    const lv = levelFrom(`${l.level} ${LEVEL_LABEL[l.level]}`);
    return (
      <Link
        href={l.locked ? "/subscription?reason=free_tier" : `/learn/${l.id}`}
        className="ks-card flex h-full flex-col gap-3 rounded-2xl border border-line bg-surface p-5 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
      >
        {lv || (next?.id === l.id && practised === 0) ? (
          <span className="flex flex-wrap items-center gap-2">
            {lv ? <LevelTag level={lv} compact /> : null}
            {next?.id === l.id && practised === 0 ? <StartHereTag /> : null}
          </span>
        ) : null}
        <span className="text-base font-bold leading-snug">{l.title}</span>
        <span className="text-sm leading-relaxed text-muted">{l.summary}</span>
        <span className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          {l.locked ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted"><Lock aria-hidden className="h-3.5 w-3.5" /> Full version</span> : <StatusBadge status={l.status} />}
          <span className="text-xs text-muted">{l.goals_met} of {l.goals_total} goals met</span>
        </span>
        {l.unmet_prerequisites.length ? (
          <span className="text-xs leading-relaxed text-muted">Builds on {l.unmet_prerequisites.map((p) => title.get(p) ?? p).join(", ")}</span>
        ) : null}
      </Link>
    );
  };

  return (
    <div className="space-y-10">
      <div className="ks-rise flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-line bg-surface p-6">
        <p className="text-sm" role="status">
          <span className="text-lg font-bold">{practised} of {total}</span> lessons practised
        </p>
        {next ? (
          <Link href={`/learn/${next.id}`} className={buttonStyles({ variant: "primary" })}>
            {practised === 0 && next.status === "not_started" ? "Start with" : "Continue with"} {next.title}
          </Link>
        ) : (
          <p className="text-sm text-muted">Every lesson is practised. Revisit any of them below.</p>
        )}
      </div>

      <div className="space-y-5">
        <form role="search" className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_12rem_12rem]" onSubmit={(e) => e.preventDefault()}>
          <SearchField label="Search lessons" value={q} onChange={setQ} placeholder="gospel, ii-V-I, vamp, 6/8…" />
          <label className="block text-sm">
            <span className="mb-2 block font-medium">Level</span>
            <select className={selectClass} value={level} onChange={(e) => setLevel(e.target.value as Level | "all")}>
              <option value="all">Any level</option>
              {LEVEL_ORDER.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-2 block font-medium">Group by</span>
            <select className={selectClass} value={view} onChange={(e) => setView(e.target.value as "category" | "level")}>
              <option value="category">Category</option>
              <option value="level">Level</option>
            </select>
          </label>
        </form>
        <CategoryChips label="Lesson categories" categories={LESSON_CATEGORIES} counts={counts} total={levelled.length} value={category} onChange={setCategory} />
        <p className="text-sm text-muted" role="status">
          {shown.length} {shown.length === 1 ? "lesson" : "lessons"}
          {searching ? <> · <button type="button" onClick={clear} className="font-semibold underline underline-offset-4">Clear filters</button></> : null}
        </p>
      </div>

      {shown.length === 0 ? (
        <EmptyState>No lesson matches that. Try a shorter word, another category, or clear the filters.</EmptyState>
      ) : view === "category" ? (
        <CategoryGroups groups={groups} keyOf={(l) => l.id} renderItem={card} showAll={searching} />
      ) : (
        <div className="space-y-14">
          {groupByLevel(shown).map((g) => {
            const lv = levelFrom(`${g.level} ${LEVEL_LABEL[g.level]}`);
            return (
              <section key={g.level} aria-labelledby={`lv-${g.level}`} className="ks-rise">
                <h2 id={`lv-${g.level}`} className="text-xl font-bold tracking-tight">{LEVEL_LABEL[g.level]} <span className="ml-1 text-sm font-semibold text-muted">{g.lessons.length}</span></h2>
                {lv ? <p className="mb-5 mt-1 text-sm text-muted">{levelBlurb(lv)}</p> : <div className="mb-5" />}
                <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {g.lessons.map((l, i) => (
                    <li key={l.id} className="ks-rise" style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>{card(l)}</li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      <p className="text-xs text-muted">{data.note}</p>
    </div>
  );
}
