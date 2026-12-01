"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAction } from "@/components/auth/useAction";
import { Notice } from "@/components/ui/Notice";
import { api } from "@/lib/api";

/**
 * "Continue with Google" (Google Identity Services).
 * Needs NEXT_PUBLIC_GOOGLE_CLIENT_ID at build time; renders nothing without it,
 * so the forms keep working until Google is configured.
 * The signed ID token is sent to POST /api/v1/auth/google, which must verify it.
 */
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const SRC = "https://accounts.google.com/gsi/client";

type Credential = { credential?: string };
type GoogleId = {
  initialize: (o: { client_id: string; callback: (r: Credential) => void; ux_mode?: "popup"; auto_select?: boolean }) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
    const s = existing ?? document.createElement("script");
    s.addEventListener("load", () => resolve(), { once: true });
    s.addEventListener("error", () => reject(new Error("gsi")), { once: true });
    if (!existing) {
      s.src = SRC;
      s.async = true;
      document.head.appendChild(s);
    }
  });
}

export function GoogleSignIn({ text = "continue_with" }: { text?: "signin_with" | "signup_with" | "continue_with" }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const { pending, error, run } = useAction();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!CLIENT_ID) return;
    let cancelled = false;
    loadScript()
      .then(() => {
        const g = window.google?.accounts.id;
        if (cancelled || !g || !box.current) return;
        g.initialize({
          client_id: CLIENT_ID,
          ux_mode: "popup",
          callback: async ({ credential }) => {
            if (!credential) return;
            const r = await run(() => api<{ status: "signed_in" | "needs_registration" }>("/api/v1/auth/google", { method: "POST", body: { credential } }));
            if (!r.ok) return;
            if (r.data.status === "needs_registration") {
              // No account with this email yet: finish creating it (birth date, location, consent).
              router.push("/register/google");
            } else {
              router.replace("/dashboard");
              router.refresh();
            }
          },
        });
        const width = Math.min(400, Math.max(200, Math.round(box.current.clientWidth)));
        g.renderButton(box.current, { type: "standard", theme: "outline", size: "large", text, shape: "rectangular", logo_alignment: "left", width });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!CLIENT_ID) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-sm text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {failed ? <Notice tone="error">Google sign-in could not load. Check your connection or use your password.</Notice> : null}
      <div ref={box} className={`flex min-h-11 w-full justify-center ${pending ? "pointer-events-none opacity-60" : ""}`} />
    </div>
  );
}
