"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CategoryChips } from "@/components/browse/CategoryChips";
import { CategoryGroups } from "@/components/browse/CategoryGroups";
import { SearchField } from "@/components/browse/SearchField";
import { MOVEMENT_CATEGORIES, type MovementCategoryId, countBy, groupInto, movementCategory } from "@/lib/browse/categories";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { Skeleton } from "@/components/ui/Skeleton";
import { prettyNote, selectClass, useDebounced } from "@/components/piano/shared";
import { failureText } from "@/lib/api";
import { Lock } from "lucide-react";
import { prefetchMovement } from "@/lib/movements/cache";
import { COMMON_METERS, meterLabel } from "@/lib/movements/meter";
import { LEVELS, LEVEL_INFO, type ListFilters, type MovementSummary, listMovements } from "@/lib/movements/api";

export function MovementBrowser() {
  const [q, setQ] = useState("");
  const [level, setLevel] = useState<ListFilters["level"]>("");
  const [mode, setMode] = useState<ListFilters["mode"]>("");
  const [meter, setMeter] = useState("");
  const [category, setCategory] = useState<MovementCategoryId | "all">("all");
  const dq = useDebounced(q, 250);
  const [items, setItems] = useState<MovementSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void listMovements({ q: dq.trim(), level, mode }).then((r) => {
      if (cancelled) return;
      if (r.ok) {
        setItems(r.data.items);
        setError(null);
      } else setError(failureText(r));
    });
    return () => {
      cancelled = true;
    };
  }, [dq, level, mode]);

  const metered = items && meter ? items.filter((m) => meterLabel(m.time_signature) === meter) : items;
  const counts = useMemo(() => countBy(metered ?? [], movementCategory), [metered]);
  const shown = category === "all" ? metered : (metered ?? []).filter((m) => movementCategory(m) === category);
  const groups = useMemo(() => groupInto(shown ?? [], MOVEMENT_CATEGORIES, movementCategory), [shown]);
  // While the list is on screen, quietly warm the first two open progressions, so tapping one
  // feels instant on a phone. Touching or hovering a card warms that one too (see the links).
  useEffect(() => {
    if (!shown) return;
    const first = shown.filter((m) => !m.locked).slice(0, 2).map((m) => m.slug);
    const run = () => first.forEach(prefetchMovement);
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(run);
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(run, 800);
    return () => window.clearTimeout(t);
  }, [shown]);
  const filtered = Boolean(dq.trim() || level || mode || meter || category !== "all");

  return (
    <div className="space-y-7">
      <form role="search" className="grid grid-cols-1 gap-4 sm:grid-cols-4" onSubmit={(e) => e.preventDefault()}>
        <SearchField label="Search" value={q} onChange={setQ} placeholder="ii-V-I, gospel, vamp, blues…" />
        <label className="block text-sm">
          <span className="mb-2 block font-medium">Level</span>
          <select className={selectClass} value={level} onChange={(e) => setLevel(e.target.value as ListFilters["level"])}>
            <option value="">Any level</option>
            {LEVELS.map((l) => <option key={l} value={l}>{LEVEL_INFO[l].label}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-2 block font-medium">Key type</span>
          <select className={selectClass} value={mode} onChange={(e) => setMode(e.target.value as ListFilters["mode"])}>
            <option value="">Major and minor</option>
            <option value="major">Major</option>
            <option value="minor">Minor</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-2 block font-medium">Time signature</span>
          <select className={selectClass} value={meter} onChange={(e) => setMeter(e.target.value)}>
            <option value="">Any</option>
            {COMMON_METERS.map((m) => <option key={meterLabel(m)} value={meterLabel(m)}>{meterLabel(m)}</option>)}
          </select>
        </label>
      </form>
      {metered && metered.length > 0 ? (
        <CategoryChips label="Progression categories" categories={MOVEMENT_CATEGORIES} counts={counts} total={metered.length} value={category} onChange={setCategory} />
      ) : null}

      {error ? <Notice tone="error">{error}</Notice> : null}
      {items === null && !error ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)}
        </div>
      ) : null}
      {shown?.length === 0 ? (
        <EmptyState>
          {filtered
            ? "No movement matches those filters. Try fewer filters or a different word."
            : "No movements are published yet. An educator can publish them from Content Admin."}
        </EmptyState>
      ) : null}
      {shown ? (
        <p className="text-sm text-muted" role="status">
          {shown.length} {shown.length === 1 ? "progression" : "progressions"}
          {filtered ? <> · <button type="button" onClick={() => { setQ(""); setLevel(""); setMode(""); setMeter(""); setCategory("all"); }} className="font-semibold underline underline-offset-4">Clear filters</button></> : null}
        </p>
      ) : null}
      {shown && shown.length > 0 ? (
        <CategoryGroups
          groups={groups}
          keyOf={(m) => m.slug}
          showAll={filtered}
          limit={6}
          gridClass="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3"
          renderItem={(m) => (
            <Link
              href={m.locked ? "/subscription?reason=free_tier" : `/progressions/${m.slug}`}
              onPointerEnter={() => (m.locked ? undefined : prefetchMovement(m.slug))}
              onTouchStart={() => (m.locked ? undefined : prefetchMovement(m.slug))}
              onFocus={() => (m.locked ? undefined : prefetchMovement(m.slug))}
              className="ks-card flex h-full flex-col gap-3 rounded-2xl border border-line bg-surface p-5 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span className="flex items-start justify-between gap-2 text-lg font-bold leading-snug">
                {prettyNote(m.name)}
                {m.locked ? <span className="inline-flex shrink-0 items-center gap-1 pt-1 text-xs font-semibold text-muted"><Lock aria-hidden className="h-3.5 w-3.5" /> Full version</span> : null}
              </span>
              <span className="text-sm text-muted">{prettyNote(m.key)} · {m.tempo} BPM · <span className="font-semibold">{meterLabel(m.time_signature)}</span></span>
              <span className="text-sm leading-relaxed">{m.chords.slice(0, 8).map(prettyNote).join("  ")}{m.chords.length > 8 ? " …" : ""}</span>
              <span className="mt-auto flex flex-wrap gap-2 pt-2">
                {m.tags.slice(0, 4).map((t) => (
                  <span key={t} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs text-muted">{t}</span>
                ))}
              </span>
              <span className="text-xs text-muted">{m.levels.length} levels, beginner to expert</span>
            </Link>
          )}
        />
      ) : null}
    </div>
  );
}
