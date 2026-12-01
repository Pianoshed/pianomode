"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Field } from "@/components/auth/Field";
import { GoogleSignIn } from "@/components/auth/GoogleSignIn";
import { ProfileFields, emptyProfile, profileBody, ageOf } from "@/components/auth/ProfileFields";
import { useAction } from "@/components/auth/useAction";
import { Notice } from "@/components/ui/Notice";
import { buttonStyles } from "@/components/ui/button";
import { api } from "@/lib/api";

export function RegisterForm() {
  const { pending, error, run } = useAction();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [profile, setProfile] = useState(emptyProfile);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const age = ageOf(profile.dateOfBirth);
    if (age !== null && age < 13) return;
    const r = await run(() =>
      api("/api/v1/auth/register", {
        method: "POST",
        body: { email, password, display_name: displayName, ...profileBody(profile) },
      }),
    );
    if (r.ok) setSentTo(email);
  }

  if (sentTo) {
    return (
      <div className="space-y-4">
        <Notice tone="success">
          We sent a message to {sentTo}. Open the link in it to finish creating your account.
        </Notice>
        <Link href="/login" className={buttonStyles({ variant: "secondary" })}>
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Field label="Your name" autoComplete="name" required maxLength={100} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
      <Field label="Email" type="email" name="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <Field label="Password" type="password" name="new-password" autoComplete="new-password" required minLength={10} maxLength={128} hint="At least 10 characters. A few words in a row works well." value={password} onChange={(e) => setPassword(e.target.value)} />
      <ProfileFields value={profile} onChange={setProfile} />
      <button type="submit" disabled={pending} className={`${buttonStyles()} w-full`}>
        {pending ? "Creating account…" : "Create free account"}
      </button>
      <GoogleSignIn text="signup_with" />
      <p className="text-sm text-muted">
        Free forever: the Interactive Piano, the first lessons and starter progressions. Subscribe any time to unlock the rest.
      </p>
      <p className="text-sm">
        Already have an account?{" "}
        <Link href="/login" className="underline underline-offset-4">Sign in</Link>
      </p>
    </form>
  );
}
