"use client";

import { CircleHelp, Lightbulb } from "lucide-react";
import { type ReactNode, useId } from "react";

/** A small "?" that explains a control or panel on hover, keyboard focus or tap. */
export function HelpTip({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <span className="ks-help-wrap">
      <button type="button" aria-label={`About ${label}`} aria-describedby={id} className="ks-help">
        <CircleHelp aria-hidden className="h-4 w-4" />
      </button>
      <span id={id} role="tooltip" className="ks-tip">{children}</span>
    </span>
  );
}

/** A quiet callout for guidance. Not an alert: nothing is wrong. */
export function Tip({ title = "Tip", children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <aside className={`flex max-w-[68ch] items-start gap-3 rounded-lg border border-accent/25 bg-accent-soft p-3 text-sm ${className}`}>
      <Lightbulb aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-muted">{children}</p>
      </div>
    </aside>
  );
}
