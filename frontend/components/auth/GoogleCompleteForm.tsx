"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Field } from "@/components/auth/Field";
import { ProfileFields, ageOf, emptyProfile, profileBody } from "@/components/auth/ProfileFields";
import { useAction } from "@/components/auth/useAction";
import { Notice } from "@/components/ui/Notice";
import { buttonStyles } from "@/components/ui/button";
import { api } from "@/lib/api";

/** Last step of "Continue with Google" for an email that has no account yet. */
export function GoogleCompleteForm() {
  const router = useRouter();
  const { pending, error, run } = useAction();
  const [who, setWho] = useState<{ email: string; name: string } | null>(null);
  const [expired, setExpired] = useState(false);
  const [name, setName] = useState("");
  const [profile, setProfile] = useState(emptyProfile);

  useEffect(() => {
    api<{ email: string; name: string }>("/api/v1/auth/google/pending").then((r) => {
      if (r.ok) {
        setWho(r.data);
        setName(r.data.name);
      } else setExpired(true);
    });
  }, []);

  if (expired) {
    return (
      <div className="space-y-4">
        <Notice tone="error">Your Google sign-in expired. Start again.</Notice>
        <Link href="/register" className={buttonStyles({ variant: "secondary" })}>Back to create account</Link>
      </div>
    );
  }
  if (!who) return <p className="text-muted">Loading…</p>;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const age = ageOf(profile.dateOfBirth);
    if (age !== null && age < 13) return;
    const r = await run(() => api("/api/v1/auth/google/complete", { method: "POST", body: { display_name: name, ...profileBody(profile) } }));
    if (r.ok) {
      router.replace("/dashboard");
      router.refresh();
    } else if (r.code === "google_ticket_expired") setExpired(true);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Notice tone="info">No account exists for {who.email} yet. Add a few details to create one.</Notice>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Field label="Your name" name="name" autoComplete="name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
      <ProfileFields value={profile} onChange={setProfile} />
      <button type="submit" disabled={pending} className={`${buttonStyles()} w-full`}>
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
