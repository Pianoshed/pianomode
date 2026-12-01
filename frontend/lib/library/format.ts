import type { ItemKind } from "@/lib/library/types";

export const KIND_LABEL: Record<ItemKind, string> = {
  midi: "MIDI project",
  audio: "Audio analysis",
  progression: "Chord progression",
};

/** Where a saved item opens. Progressions need their saved settings, so they are opened by the page. */
export function studioHref(kind: "midi" | "audio", id: string): string {
  return `/${kind}?project=${encodeURIComponent(id)}`;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Share of a limit used, 0 to 100. */
export function percentUsed(used: number, max: number): number {
  return max <= 0 ? 0 : Math.min(100, Math.round((used / max) * 100));
}

const LAGOS = "Africa/Lagos";
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: LAGOS, year: "numeric", month: "2-digit", day: "2-digit" });

/** The calendar day of a moment in Nigerian time, as a day count. Fixed to one zone so the server
 *  and the browser always agree (a server-rendered "Today" must not turn into "Yesterday" when the
 *  browser hydrates it, which React reports as hydration error #418). */
function lagosDay(x: Date): number {
  const [y, m, d] = dayFormat.format(x).split("-").map(Number);
  return Date.UTC(y as number, (m as number) - 1, d as number) / 86_400_000;
}

/** "Today", "Yesterday", "3 days ago", or a date, by the calendar in Nigerian time. */
export function relativeDay(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const days = lagosDay(now) - lagosDay(d);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: LAGOS });
}
