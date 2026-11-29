import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";

export type Level = "beginner" | "intermediate" | "advanced";

const LEVELS: Record<Level, { label: string; bars: number; blurb: string }> = {
  beginner: { label: "Beginner", bars: 1, blurb: "No experience needed." },
  intermediate: { label: "Intermediate", bars: 2, blurb: "Assumes you know the basics." },
  advanced: { label: "Advanced", bars: 3, blurb: "Detailed tools for experienced players." },
};

/** Turns whatever label the data uses ("Beginner", "level 2 – intermediate") into a Level, or null. */
export function levelFrom(text: string | null | undefined): Level | null {
  const t = (text ?? "").toLowerCase();
  if (t.includes("begin") || t.includes("intro") || t.includes("found")) return "beginner";
  if (t.includes("inter")) return "intermediate";
  if (t.includes("adv") || t.includes("expert")) return "advanced";
  return null;
}

export const levelBlurb = (l: Level): string => LEVELS[l].blurb;

/** Difficulty tag. Three small bars show the level by shape as well as colour. */
export function LevelTag({ level, compact = false }: { level: Level; compact?: boolean }) {
  const { label, bars } = LEVELS[level];
  return (
    <span className={`ks-tag ks-tag-${level} ${compact ? "!py-0 !text-[0.68rem]" : ""}`}>
      <span aria-hidden className="ks-meter">
        {[1, 2, 3].map((n) => <i key={n} className={n <= bars ? "on" : ""} />)}
      </span>
      {label}
    </span>
  );
}

export function TopicTag({ children }: { children: ReactNode }) {
  return <span className="ks-tag ks-tag-topic">{children}</span>;
}

export function StartHereTag() {
  return (
    <span className="ks-tag ks-tag-start">
      <Sparkles aria-hidden className="h-3 w-3" /> Start here
    </span>
  );
}
