"use client";

import { createContext, useContext, type ReactNode } from "react";

/** "free": signed in without a plan or trial, so only a taste of the app opens.
 *  "full": a plan, trial, institution seat or staff role. The API enforces this on every call;
 *  the screens use it to show locks and invitations instead of errors. */
export type Tier = "free" | "full";
const TierContext = createContext<Tier>("full");

export function TierProvider({ tier, children }: { tier: Tier; children: ReactNode }) {
  return <TierContext.Provider value={tier}>{children}</TierContext.Provider>;
}
export const useTier = (): Tier => useContext(TierContext);
