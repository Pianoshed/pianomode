import type { ReactNode } from "react";
import { HelpTip } from "@/components/ui/Helper";

export function Card({
  title,
  action,
  children,
  className = "",
  help,
  tag,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Short plain-language explanation, shown from a "?" beside the title. */
  help?: string;
  /** A small tag beside the title, e.g. a <LevelTag />. */
  tag?: ReactNode;
}) {
  return (
    <section className={`ks-card ks-rise rounded-xl border border-line bg-surface p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <h2 className="text-base font-semibold">{title}</h2>
          {help ? <HelpTip label={title}>{help}</HelpTip> : null}
          {tag}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
