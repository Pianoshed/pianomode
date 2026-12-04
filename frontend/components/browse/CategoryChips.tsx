"use client";

import type { Category } from "@/lib/browse/categories";

type Props<Id extends string> = {
  label: string;
  categories: readonly Category<Id>[];
  counts: ReadonlyMap<Id, number>;
  total: number;
  value: Id | "all";
  onChange: (next: Id | "all") => void;
};

/** A row of category buttons with how many items each holds. Empty categories are left out.
 *  On a phone the row scrolls sideways so it never takes the whole screen. */
export function CategoryChips<Id extends string>({ label, categories, counts, total, value, onChange }: Props<Id>) {
  const chip = (active: boolean) =>
    `ks-chip inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${
      active ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface hover:bg-surface-2"
    }`;
  return (
    <div role="group" aria-label={label} className="-mx-5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:overflow-visible sm:px-0">
      <div className="flex gap-2.5 sm:flex-wrap">
        <button type="button" aria-pressed={value === "all"} onClick={() => onChange("all")} className={chip(value === "all")}>
          All <span className="text-xs font-bold opacity-75">{total}</span>
        </button>
        {categories.map((c) => {
          const n = counts.get(c.id) ?? 0;
          if (!n) return null;
          const active = value === c.id;
          return (
            <button key={c.id} type="button" aria-pressed={active} onClick={() => onChange(active ? "all" : c.id)} className={chip(active)}>
              {c.label} <span className="text-xs font-bold opacity-75">{n}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
