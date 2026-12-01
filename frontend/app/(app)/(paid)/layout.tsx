import type { ReactNode } from "react";
import { UpgradeGate } from "@/components/billing/UpgradeGate";
import { isFreeTier } from "@/lib/billing/format";
import { getBillingStatus } from "@/lib/billing/server";

/**
 * The tools that are part of the full version: Practice Room, MIDI Studio, Audio Analyzer, Theory,
 * the Score Library and the Library. The Interactive Piano, Learn and Progressions sit in the (free) group beside
 * it, because the free version opens part of them. Dashboard, Subscription, Institution, Settings
 * and Admin sit outside both, so a person without a plan can always reach the page that fixes it.
 * The API refuses these tools too (HTTP 402); this only shows an invitation instead of errors.
 */
export const dynamic = "force-dynamic";

export default async function PaidLayout({ children }: { children: ReactNode }) {
  const status = await getBillingStatus();
  // If the status cannot be fetched, show the page: the API still enforces access on every call.
  if (isFreeTier(status)) return <UpgradeGate />;
  return children;
}
