import { describe, expect, it } from "vitest";
import { credentialsCsv, currenciesOf, describeEntitlement, formatMoney, formatNaira, isFreeTier, parseNairaToKobo, parseNames, planPrice, soldIn, subscribeLabel } from "@/lib/billing/format";
import type { BillingStatus, Entitlement, Plan, PlansResponse } from "@/lib/billing/types";

const ent = (o: Partial<Entitlement>): Entitlement => ({
  has_access: true,
  source: "individual",
  plan_code: "individual",
  ends_at: "2026-12-14T12:00:00Z",
  days_left: 30,
  institution_name: null,
  reason: "ok",
  ...o,
});

describe("formatNaira", () => {
  it("formats whole naira with separators", () => {
    expect(formatNaira(1_500_000)).toBe("₦15,000");
    expect(formatNaira(8_000_000)).toBe("₦80,000");
    expect(formatNaira(15_000_000)).toBe("₦150,000");
    expect(formatNaira(0)).toBe("₦0");
  });
  it("keeps kobo when present", () => {
    expect(formatNaira(150_050)).toBe("₦1,500.50");
    expect(formatNaira(5)).toBe("₦0.05");
  });
});

describe("describeEntitlement", () => {
  it("counts trial days with correct plurals", () => {
    expect(describeEntitlement(ent({ source: "trial", plan_code: "trial", days_left: 1 })).headline).toBe("Free trial: 1 day left");
    expect(describeEntitlement(ent({ source: "trial", plan_code: "trial", days_left: 5 })).headline).toBe("Free trial: 5 days left");
  });
  it("tells the truth that plans do not renew by themselves", () => {
    expect(describeEntitlement(ent({})).detail).toMatch(/do not renew by themselves/);
  });
  it("sends seats to their manager, not to a payment screen", () => {
    const t = describeEntitlement(
      ent({ has_access: false, source: "none", reason: "institution_expired", institution_name: "Grace School" }),
    );
    expect(t.tone).toBe("error");
    expect(t.detail).toContain("Grace School");
    expect(t.detail).not.toMatch(/choose a plan/i);
  });
  it("distinguishes an ended trial from an ended plan", () => {
    expect(describeEntitlement(ent({ has_access: false, source: "none", reason: "expired", plan_code: "trial" })).headline).toMatch(/trial/);
    expect(describeEntitlement(ent({ has_access: false, source: "none", reason: "expired" })).headline).toBe("Your plan has ended");
  });
});

describe("credentialsCsv", () => {
  it("quotes cells and doubles inner quotes", () => {
    const csv = credentialsCsv('St "Mary"', [{ id: "1", name: "Ada, A.", login_id: "ABCD-001", password: "pw" }]);
    expect(csv.split("\r\n")[1]).toBe('"St ""Mary""","Ada, A.","ABCD-001","pw"');
  });
  it("defuses spreadsheet formulas in names", () => {
    const csv = credentialsCsv("S", [{ id: "1", name: "=HYPERLINK(1)", login_id: "A-1", password: "p" }]);
    expect(csv).toContain(`"'=HYPERLINK(1)"`);
  });
});

describe("parseNames", () => {
  it("drops blank lines and tidies spaces", () => {
    expect(parseNames("  Ada   Obi \n\n Tunde\r\n   \n")).toEqual(["Ada Obi", "Tunde"]);
  });
});

const st = (e: Partial<Entitlement>, can_purchase = true): BillingStatus => ({
  entitlement: ent(e),
  can_purchase,
  institution_role: null,
});

describe("subscribeLabel", () => {
  it("asks trial users to subscribe", () => {
    expect(subscribeLabel(st({ source: "trial", plan_code: "trial", days_left: 5 }))).toBe("Subscribe");
  });
  it("says so plainly when access has ended", () => {
    expect(subscribeLabel(st({ has_access: false, source: "none", reason: "expired" }))).toBe("Subscribe to continue");
  });
  it("asks paid users to renew only in the last week", () => {
    expect(subscribeLabel(st({ days_left: 7 }))).toBe("Renew (7 days left)");
    expect(subscribeLabel(st({ days_left: 1 }))).toBe("Renew (1 day left)");
    expect(subscribeLabel(st({ days_left: 8 }))).toBeNull();
  });
  it("never nags staff, institution logins or a signed-out page", () => {
    expect(subscribeLabel(st({ source: "staff", days_left: null }))).toBeNull();
    expect(subscribeLabel(st({ source: "institution", days_left: 2 }, false))).toBeNull();
    expect(subscribeLabel(st({ has_access: false, source: "none" }, false))).toBeNull();
    expect(subscribeLabel(null)).toBeNull();
  });
});

describe("parseNairaToKobo", () => {
  it("reads plain, comma and symbol amounts", () => {
    expect(parseNairaToKobo("5000")).toBe(500_000);
    expect(parseNairaToKobo("₦5,000.50")).toBe(500_050);
    expect(parseNairaToKobo(" 12.5 ")).toBe(1_250);
  });
  it("rejects anything that is not a positive amount", () => {
    for (const bad of ["", "0", "-5", "abc", "1.234", "1e5", "5,00,0x"]) expect(parseNairaToKobo(bad)).toBeNull();
  });
});

describe("the free version", () => {
  const status = (e: object) => ({ entitlement: { ...ent({}), ...e }, can_purchase: true, institution_role: null }) as never;
  it("is a signed-in person with no access", () => {
    expect(isFreeTier(status({ has_access: false, source: "none", reason: "none" }))).toBe(true);
    expect(isFreeTier(status({ has_access: true, tier: "free" }))).toBe(true);
  });
  it("is not a trial, a plan or staff, nor an unknown status", () => {
    expect(isFreeTier(status({ has_access: true, source: "trial" }))).toBe(false);
    expect(isFreeTier(status({ has_access: true, tier: "full" }))).toBe(false);
    expect(isFreeTier(null)).toBe(false);
  });
});

describe("a free account", () => {
  const free = ent({ has_access: false, source: "none", reason: "none" });
  it("is told what it has and invited to subscribe", () => {
    expect(describeEntitlement(free).headline).toBe("Free version");
    expect(subscribeLabel({ entitlement: free, can_purchase: true, institution_role: null })).toBe("Subscribe");
  });
});

import { maxUnits, planPrice, unitsText } from "@/lib/billing/format";

describe("short passes", () => {
  const plan = { code: "individual", name: "Individual", kind: "individual" as const, seats: null, monthly_kobo: 1_500_000, daily_kobo: 200_000, weekly_kobo: 500_000 };
  it("prices a plan per period", () => {
    expect(planPrice(plan, "day")).toBe(200_000);
    expect(planPrice(plan, "week")).toBe(500_000);
    expect(planPrice(plan, "month")).toBe(1_500_000);
    expect(planPrice({ ...plan, daily_kobo: null, weekly_kobo: undefined }, "week")).toBeNull();
  });
  it("words the units", () => {
    expect(unitsText(1, "day")).toBe("1 day");
    expect(unitsText(2, "week")).toBe("2 weeks");
    expect(unitsText(1)).toBe("1 month");
  });
  it("limits the units per period", () => {
    expect(maxUnits({ currency: "NGN", max_months: 12, plans: [] }, "day")).toBe(30);
    expect(maxUnits({ currency: "NGN", max_months: 12, max_units: { week: 8 }, plans: [] }, "week")).toBe(8);
  });
});

describe("multi-currency prices", () => {
  const plan: Plan = {
    code: "individual",
    name: "Individual",
    kind: "individual",
    seats: null,
    monthly_kobo: 1_500_000,
    weekly_kobo: 500_000,
    daily_kobo: 200_000,
    prices: { USD: { month: 1000, week: 350, day: 150 } },
  };
  it("formats other currencies", () => {
    expect(formatMoney(1000, "USD")).toBe("$10");
    expect(formatMoney(350, "USD")).toBe("$3.50");
    expect(formatMoney(1_500_000, "NGN")).toBe("₦15,000");
    expect(formatMoney(130_000, "KES")).toBe("KSh 1,300");
    expect(formatMoney(5_000, "XYZ")).toBe("XYZ 50");
  });
  it("reads the price for the chosen currency", () => {
    expect(planPrice(plan, "month")).toBe(1_500_000);
    expect(planPrice(plan, "week", "USD")).toBe(350);
    expect(planPrice(plan, "day", "GHS")).toBeNull();
  });
  it("knows what is sold where", () => {
    expect(soldIn(plan, "USD")).toBe(true);
    expect(soldIn(plan, "GHS")).toBe(false);
    expect(soldIn(plan, "NGN")).toBe(true);
  });
  it("lists the home currency first and survives an old API", () => {
    const base = { currency: "NGN", max_months: 12, plans: [plan] } satisfies PlansResponse;
    expect(currenciesOf(base)).toEqual(["NGN"]);
    expect(currenciesOf({ ...base, currencies: ["USD", "NGN"] })).toEqual(["NGN", "USD"]);
  });
});
