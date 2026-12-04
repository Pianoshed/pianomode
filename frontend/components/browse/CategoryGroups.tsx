"use client";

import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { Category } from "@/lib/browse/categories";

type Group<T, Id extends string> = { category: Category<Id>; items: T[] };

type Props<T, Id extends string> = {
  groups: readonly Group<T, Id>[];
  renderItem: (item: T, indexInGroup: number) => ReactNode;
  keyOf: (item: T) => string;
  /** Show every card (a search or a chosen category). Otherwise long categories show the first few. */
  showAll: boolean;
  limit?: number;
  gridClass?: string;
};

/** Sections, one per category: a heading with the count, a short line about it, then the cards.
 *  A long category shows its first few cards and a "Show all" button, so the page is an overview you
 *  can scan instead of a wall of cards. */
export function CategoryGroups<T, Id extends string>({ groups, renderItem, keyOf, showAll, limit = 6, gridClass = "grid grid-cols-1 gap-5 sm:grid-cols-2" }: Props<T, Id>) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setOpen((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-14">
      {groups.map(({ category, items }) => {
        const expanded = showAll || open.has(category.id) || items.length <= limit + 1;
        const visible = expanded ? items : items.slice(0, limit);
        const hidden = items.length - visible.length;
        return (
          <section key={category.id} aria-labelledby={`cat-${category.id}`} className="ks-rise scroll-mt-24">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
              <div>
                <h2 id={`cat-${category.id}`} className="text-xl font-bold tracking-tight">
                  {category.label} <span className="ml-1 text-sm font-semibold text-muted">{items.length}</span>
                </h2>
                <p className="mt-1 max-w-[62ch] text-sm text-muted">{category.blurb}</p>
              </div>
            </div>
            <ul className={gridClass}>
              {visible.map((item, i) => (
                <li key={keyOf(item)} className="ks-rise" style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
                  {renderItem(item, i)}
                </li>
              ))}
            </ul>
            {!showAll && items.length > limit + 1 ? (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => toggle(category.id)}
                  aria-expanded={expanded}
                  className="ks-chip inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-5 text-sm font-semibold hover:bg-surface-2"
                >
                  {expanded ? "Show fewer" : `Show all ${items.length}`}
                  <ChevronDown aria-hidden className={`h-4 w-4 transition-transform duration-300 ${expanded ? "rotate-180" : ""}`} />
                </button>
                {hidden > 0 ? <span className="sr-only">{hidden} more in this category</span> : null}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
