"use client";

import { Search, X } from "lucide-react";
import { selectClass } from "@/components/piano/shared";

type Props = { value: string; onChange: (v: string) => void; label: string; placeholder: string };

/** A search box with a clear button. */
export function SearchField({ value, onChange, label, placeholder }: Props) {
  return (
    <label className="block text-sm">
      <span className="mb-2 block font-medium">{label}</span>
      <span className="relative block">
        <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={60} className={`${selectClass} pl-10 pr-10`} />
        {value ? (
          <button type="button" aria-label="Clear search" onClick={() => onChange("")} className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-surface-2">
            <X aria-hidden className="h-4 w-4" />
          </button>
        ) : null}
      </span>
    </label>
  );
}
