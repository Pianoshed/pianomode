import type { BillingStatus, Credential, Entitlement, Period, Plan, PlansResponse } from "@/lib/billing/types";

/** Kobo (what the API and Paystack use) as naira: whole naira without decimals, otherwise two. */
export function formatNaira(kobo: number): string {
  const sign = kobo < 0 ? "-" : "";
  const abs = Math.abs(Math.round(kobo));
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const rest = abs % 100;
  return `${sign}₦${whole}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}

const SYMBOL: Record<string, string> = { NGN: "₦", USD: "$", GHS: "GH₵", ZAR: "R", KES: "KSh " };
export const CURRENCY_NAME: Record<string, string> = {
  NGN: "Nigerian naira",
  USD: "US dollars",
  GHS: "Ghana cedis",
  ZAR: "South African rand",
  KES: "Kenyan shillings",
};

/** Minor units (kobo, cents, pesewas) in any currency: whole amounts without decimals, otherwise two. */
export function formatMoney(minor: number, currency = "NGN"): string {
  const code = (currency || "NGN").toUpperCase();
  if (code === "NGN") return formatNaira(minor);
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(Math.round(minor));
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const rest = abs % 100;
  return `${sign}${SYMBOL[code] ?? `${code} `}${whole}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}

/** "5000", "₦5,000.50" or " 12.5 " as kobo. Null unless it is a positive amount with at most two decimals. */
export function parseNairaToKobo(text: string): number | null {
  const cleaned = text.replace(/[₦,\s]/g, "");
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!m) return null;
  const kobo = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0") || 0);
  return Number.isSafeInteger(kobo) && kobo > 0 ? kobo : null;
}

/** A date for display, in Nigerian time so the server and the browser agree. */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
}

export const PERIOD_LABEL: Record<Period, string> = { day: "Daily", week: "Weekly", month: "Monthly" };

/** Minor units for one `period` of `plan` in `currency` (home currency when omitted), or null when the plan is not sold that way. */
export function planPrice(plan: Plan, period: Period, currency = "NGN", home = "NGN"): number | null {
  if (currency.toUpperCase() !== home.toUpperCase()) return plan.prices?.[currency.toUpperCase()]?.[period] ?? null;
  const kobo = period === "day" ? plan.daily_kobo : period === "week" ? plan.weekly_kobo : plan.monthly_kobo;
  return kobo ?? null;
}

/** The currencies a person may pay in, home currency first. Falls back to home only when the API sends no list. */
export function currenciesOf(plans: PlansResponse): string[] {
  const home = plans.currency || "NGN";
  const list = plans.currencies?.length ? plans.currencies : [home];
  return [home, ...list.filter((c) => c !== home)];
}

/** True when the plan has at least one price in `currency`. */
export function soldIn(plan: Plan, currency: string, home = "NGN"): boolean {
  return (["month", "week", "day"] as const).some((p) => planPrice(plan, p, currency, home) !== null);
}

/** "1 day", "3 days", "2 weeks", "1 month". */
export function unitsText(n: number, period: Period = "month"): string {
  return `${n} ${period}${n === 1 ? "" : "s"}`;
}

/** Most `period`s that can be bought at once. */
export function maxUnits(plans: PlansResponse, period: Period): number {
  return plans.max_units?.[period] ?? (period === "day" ? 30 : plans.max_months);
}

const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

/** True for a signed-in person on the free version: no plan, no seat, not staff. Unknown (null) is
 *  not free, so a failed status lookup never locks anybody out; the API still enforces access. */
export function isFreeTier(status: BillingStatus | null): boolean {
  if (!status) return false;
  const e = status.entitlement;
  return e.tier ? e.tier === "free" : !e.has_access;
}

export type EntitlementText = { headline: string; detail: string; tone: "info" | "success" | "error" };

/** Plain words for the Subscription page, the dashboard and the admin screens. */
export function describeEntitlement(e: Entitlement): EntitlementText {
  const until = e.ends_at ? formatDate(e.ends_at) : null;

  if (e.has_access) {
    if (e.source === "staff") {
      return { headline: "Staff access", detail: "Your role includes every tool. No plan is needed.", tone: "success" };
    }
    if (e.source === "trial") {
      const left = e.days_left ?? 0;
      return {
        headline: `Free trial: ${days(left)} left`,
        detail: `Everything is open${until ? ` until ${until}` : ""}. Subscribe to keep it.`,
        tone: "info",
      };
    }
    if (e.source === "institution") {
      return {
        headline: e.institution_name ? `Access through ${e.institution_name}` : "Access through your institution",
        detail: `Your login is part of an institution plan${until ? ` that runs until ${until}` : ""}. Your institution's manager renews it.`,
        tone: "success",
      };
    }
    return {
      headline: "Full version",
      detail: `Every lesson and tool is open${until ? ` until ${until}` : ""}${e.days_left !== null ? ` (${days(e.days_left)} left)` : ""}. Plans do not renew by themselves: add time before it ends, or turn on automatic renewal.`,
      tone: "success",
    };
  }

  if (e.reason === "institution_expired" || e.reason === "seat_closed") {
    const name = e.institution_name ?? "your institution";
    return {
      headline: e.reason === "seat_closed" ? "This login is closed" : "Your institution's plan has ended",
      detail: `Access comes from ${name}. Ask its manager to renew or reopen it. Meanwhile the free version is open.`,
      tone: "error",
    };
  }
  if (e.reason === "expired") {
    return {
      headline: e.plan_code === "trial" ? "Your trial has ended" : "Your plan has ended",
      detail: "Choose a plan to unlock every lesson and tool again. The free version stays open.",
      tone: "error",
    };
  }
  return {
    headline: "Free version",
    detail: "The Interactive Piano, the first lessons and a few starter progressions are open. Choose a plan to unlock the rest.",
    tone: "info",
  };
}

/** The label for the subscribe button in the menu, or null when the person should not be asked. */
export function subscribeLabel(status: BillingStatus | null): string | null {
  if (!status || !status.can_purchase) return null;
  const e = status.entitlement;
  if (e.source === "staff" || e.source === "institution") return null;
  if (!e.has_access) return e.reason === "expired" ? "Subscribe to continue" : "Subscribe";
  if (e.source === "trial") return "Subscribe";
  if (e.days_left !== null && e.days_left <= 7) return `Renew (${days(e.days_left)} left)`;
  return null;
}

/** Spreadsheet programs run a cell that starts with one of these as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;
const cell = (value: string) => `"${(FORMULA_START.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

/** The logins to hand out, as CSV that opens safely in Excel. */
export function credentialsCsv(institution: string, rows: readonly Credential[]): string {
  const lines = [["Institution", "Name", "Login ID", "Password"].map(cell).join(",")];
  for (const r of rows) lines.push([institution, r.name, r.login_id, r.password].map(cell).join(","));
  return lines.join("\r\n");
}

/** One name per line, extra spaces and blank lines removed. */
export function parseNames(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}
