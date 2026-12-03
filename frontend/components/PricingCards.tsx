"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonStyles } from "@/components/ui/button";
import { CURRENCY_NAME, currenciesOf, formatMoney, planPrice, soldIn } from "@/lib/billing/format";
import type { PlansResponse } from "@/lib/billing/types";

const INDIVIDUAL_PERKS = [
  "Every lesson and progression, any key and time signature",
  "Practice Room, Music Theory and your Library",
  "MIDI Studio and Audio Analyzer",
];

/** The landing page's price cards, with a currency switch. Prices come from the API, so changing a
 *  price or switching a currency on in the backend shows up here with no code change. */
export function PricingCards({ plans, buy }: { plans: PlansResponse; buy: { href: string; label: string } }) {
  const home = plans.currency || "NGN";
  const currencies = currenciesOf(plans);
  const [currency, setCurrency] = useState(home);

  // Same remembered choice as the Subscription page.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("pay_currency");
      if (saved && currencies.includes(saved)) setCurrency(saved);
    } catch {
      /* storage can be blocked; naira stays selected */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function pick(next: string) {
    setCurrency(next);
    try {
      window.localStorage.setItem("pay_currency", next);
    } catch {
      /* ignore */
    }
  }

  const price = (p: Parameters<typeof planPrice>[0], per: "day" | "week" | "month") => planPrice(p, per, currency, home);
  const money = (minor: number) => formatMoney(minor, currency);
  const individual = plans.plans.find((p) => p.kind === "individual" && soldIn(p, currency, home));
  const institutions = plans.plans.filter((p) => p.kind === "institution" && soldIn(p, currency, home));
  const extras = individual
    ? [price(individual, "week") !== null ? `${money(price(individual, "week") ?? 0)} a week` : null, price(individual, "day") !== null ? `${money(price(individual, "day") ?? 0)} a day` : null].filter(Boolean)
    : [];

  return (
    <>
      {currencies.length > 1 ? (
        <div role="group" aria-label="Show prices in" className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Prices in</span>
          {currencies.map((c) => (
            <button
              key={c}
              type="button"
              title={CURRENCY_NAME[c] ?? c}
              aria-pressed={c === currency}
              onClick={() => pick(c)}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${
                c === currency ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface hover:bg-surface-2"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {individual ? (
          <div className="rounded-xl border border-accent bg-accent-soft p-5 sm:row-span-2">
            <h3 className="text-lg font-bold">{individual.name}</h3>
            <p className="mt-2">
              <span className="text-4xl font-extrabold">{money(price(individual, "month") ?? 0)}</span> <span className="text-muted">a month</span>
            </p>
            {extras.length ? <p className="mt-1 text-sm text-muted">Or {extras.join(", or ")}.</p> : null}
            <ul className="mt-4 space-y-2 text-sm">
              {INDIVIDUAL_PERKS.map((t) => (
                <li key={t} className="flex gap-2"><Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" />{t}</li>
              ))}
            </ul>
            <Link href={buy.href} className={`${buttonStyles({ size: "lg" })} mt-6 w-full`}>{buy.label}</Link>
          </div>
        ) : null}
        {institutions.map((p) => (
          <div key={p.code} className="rounded-xl border border-line bg-surface p-5">
            <h3 className="font-bold">{p.name}</h3>
            <p className="mt-1">
              <span className="text-2xl font-extrabold">{money(price(p, "month") ?? 0)}</span> <span className="text-sm text-muted">a month</span>
            </p>
            <p className="mt-2 text-sm text-muted">{p.seats ? `Up to ${p.seats} logins. ` : ""}Each person gets their own login with full access, all managed from one main account.</p>
          </div>
        ))}
      </div>
    </>
  );
}
