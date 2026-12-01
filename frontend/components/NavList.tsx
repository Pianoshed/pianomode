"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";
import { NavIcon } from "@/components/NavIcon";
import { useTier } from "@/components/billing/TierContext";
import { hrefFor, type NavSection } from "@/lib/nav";

export function NavList({
  sections,
  onNavigate,
}: {
  sections: NavSection[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const free = useTier() === "free";
  return (
    <nav aria-label="Main">
      {sections.map((section, idx) => (
        <ul
          key={section.id}
          className={idx === 0 ? "space-y-1" : "mt-3 space-y-1 border-t border-line pt-3"}
        >
          {section.items.map((item) => {
            const href = hrefFor(item);
            const current = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={item.slug}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={current ? "page" : undefined}
                  className={`group flex min-h-11 items-center gap-3 rounded-lg border-l-4 px-3 text-sm font-medium transition-[background-color,color,border-color] duration-200 ${
                    current
                      ? "border-accent bg-accent-soft text-fg"
                      : "border-transparent text-muted hover:bg-surface-2 hover:text-fg"
                  }`}
                >
                  <NavIcon name={item.icon} className="h-5 w-5 transition-transform duration-200 ease-out group-hover:scale-110" />
                  <span className="flex-1">{item.label}</span>
                  {free && item.access === "paid" ? <Lock aria-label="Full version only" className="h-4 w-4 shrink-0 opacity-70" /> : null}
                  {free && item.access === "partial" ? <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">Free preview</span> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ))}
    </nav>
  );
}
