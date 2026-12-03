"use client";

import Link from "next/link";
import { useId, useMemo } from "react";
import { Field } from "@/components/auth/Field";
import { Notice } from "@/components/ui/Notice";
import { countries, NG_STATES } from "@/lib/geo";

export type Profile = {
  dateOfBirth: string;
  gender: string;
  country: string;
  region: string;
  city: string;
  guardian: boolean;
  terms: boolean;
  marketing: boolean;
};

export const emptyProfile: Profile = { dateOfBirth: "", gender: "", country: "NG", region: "", city: "", guardian: false, terms: false, marketing: false };

/** The sign-up details as the API expects them. */
export function profileBody(p: Profile) {
  return {
    date_of_birth: p.dateOfBirth,
    gender: p.gender,
    country: p.country,
    region: p.region.trim(),
    city: p.city.trim() || null,
    accepted_terms: p.terms,
    guardian_consent: p.guardian,
    marketing_emails: p.marketing,
  };
}

export function ageOf(dob: string, today = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < mo || (today.getMonth() + 1 === mo && today.getDate() < d)) age -= 1;
  return age;
}

const SELECT = "min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg";

function Select({ label, value, onChange, children, name, autoComplete }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode; name: string; autoComplete?: string }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <select id={id} name={name} autoComplete={autoComplete} required className={SELECT} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </div>
  );
}

export function ProfileFields({ value, onChange }: { value: Profile; onChange: (p: Profile) => void }) {
  const list = useMemo(() => countries(), []);
  const set = (patch: Partial<Profile>) => onChange({ ...value, ...patch });
  const age = ageOf(value.dateOfBirth);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <Field label="Date of birth" type="date" name="bday" autoComplete="bday" required min="1900-01-01" max={today} value={value.dateOfBirth} onChange={(e) => set({ dateOfBirth: e.target.value })} />
      {age !== null && age < 13 ? <Notice tone="error">You must be at least 13 to create an account.</Notice> : null}
      {age !== null && age >= 13 && age < 18 ? (
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" required className="mt-1 size-4" checked={value.guardian} onChange={(e) => set({ guardian: e.target.checked })} />
          <span>I am under 18 and my parent or guardian agrees to me using this service.</span>
        </label>
      ) : null}
      <Select label="Gender" name="gender" value={value.gender} onChange={(gender) => set({ gender })}>
        <option value="" disabled>Select…</option>
        <option value="female">Female</option>
        <option value="male">Male</option>
        <option value="other">Other</option>
        <option value="prefer_not_to_say">Prefer not to say</option>
      </Select>
      <Select label="Country" name="country" autoComplete="country" value={value.country} onChange={(country) => set({ country, region: "" })}>
        {list.map((c) => (<option key={c.code} value={c.code}>{c.name}</option>))}
      </Select>
      {value.country === "NG" ? (
        <Select label="State" name="region" autoComplete="address-level1" value={value.region} onChange={(region) => set({ region })}>
          <option value="" disabled>Select your state…</option>
          {NG_STATES.map((s) => (<option key={s} value={s}>{s}</option>))}
        </Select>
      ) : (
        <Field label="State or province" name="region" autoComplete="address-level1" required maxLength={100} value={value.region} onChange={(e) => set({ region: e.target.value })} />
      )}
      <Field label="City or town (optional)" name="city" autoComplete="address-level2" maxLength={100} value={value.city} onChange={(e) => set({ city: e.target.value })} />
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" required className="mt-1 size-4" checked={value.terms} onChange={(e) => set({ terms: e.target.checked })} />
        <span>
          I agree to the <Link href="/terms" className="underline underline-offset-4">Terms</Link> and have read the{" "}
          <Link href="/privacy" className="underline underline-offset-4">Privacy</Link> page.
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="marketing" className="mt-1 size-4" checked={value.marketing} onChange={(e) => set({ marketing: e.target.checked })} />
        <span>
          Send me news and offers by email (optional).
          <span className="block text-muted">You can unsubscribe at any time.</span>
        </span>
      </label>
    </>
  );
}
