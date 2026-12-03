"use client";

import { useState } from "react";
import { useAction } from "@/components/auth/useAction";
import { Notice } from "@/components/ui/Notice";
import { buttonStyles } from "@/components/ui/button";
import { unsubscribe } from "@/lib/marketing/api";

export function UnsubscribeForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const { pending, error, run } = useAction();

  if (!token) return <Notice tone="error">This unsubscribe link is not complete. Open it again from the email.</Notice>;
  if (done) return <Notice tone="success">You are unsubscribed. We will not send you news or offers. Emails about your own plan or account are not affected.</Notice>;
  return (
    <div className="space-y-4">
      <p className="text-sm">Stop news and offers emails to this address?</p>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <button type="button" disabled={pending} className={buttonStyles()} onClick={async () => { const r = await run(() => unsubscribe(token)); if (r.ok) setDone(true); }}>
        {pending ? "Working…" : "Unsubscribe"}
      </button>
    </div>
  );
}
