"use client";

import { useEffect, useState } from "react";

/** Appears if loading takes longer than a moment, so a slow phone connection reads as "still
 *  working" and not "broken". */
export function SlowHint({ after = 2500, children }: { after?: number; children: string }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setLate(true), after);
    return () => window.clearTimeout(t);
  }, [after]);
  return late ? <p role="status" className="text-sm text-muted">{children}</p> : null;
}
