"use client";

import { useEffect, useState } from "react";
import { Notice } from "@/components/ui/Notice";
import { buttonStyles } from "@/components/ui/button";

/** How long after paying we ask people to wait before refreshing, so the plan is ready. */
export const PLAN_READY_WAIT_SECONDS = 180;

const KEY = (reference: string) => `plan_ready_cue:${reference}`;

function startedAt(reference: string): number {
  const now = Date.now();
  try {
    const saved = Number(window.sessionStorage.getItem(KEY(reference)));
    if (saved > 0 && saved <= now) return saved;
    window.sessionStorage.setItem(KEY(reference), String(now));
  } catch {
    /* storage can be blocked; the timer then restarts on reload, which is harmless */
  }
  return now;
}

export const formatCountdown = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * Shown right after a successful payment: wait 3 minutes, then refresh so the plan is ready.
 * The start time is kept per payment, so reloading the page does not restart the wait, and the
 * automatic refresh happens only once (a reload after the wait just shows the button).
 */
export function PlanReadyCue({ reference }: { reference: string }) {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const start = startedAt(reference);
    const remaining = () => Math.max(0, PLAN_READY_WAIT_SECONDS - Math.floor((Date.now() - start) / 1000));
    const initial = remaining();
    setLeft(initial);
    const alreadyWaited = initial === 0;
    const id = window.setInterval(() => {
      const r = remaining();
      setLeft(r);
      if (r === 0) {
        window.clearInterval(id);
        if (!alreadyWaited) window.location.reload();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [reference]);

  if (left === null) return null;
  return (
    <div className="space-y-3">
      <Notice>
        {left > 0 ? (
          <>
            We are getting your plan ready. Please wait about 3 minutes, then refresh this page. It refreshes by itself in{" "}
            <strong className="tabular-nums">{formatCountdown(left)}</strong>.
          </>
        ) : (
          <>Your plan should be ready now. Refresh the page to see it.</>
        )}
      </Notice>
      {left === 0 ? (
        <button type="button" onClick={() => window.location.reload()} className={buttonStyles({ variant: "secondary" })}>
          Refresh now
        </button>
      ) : null}
    </div>
  );
}
