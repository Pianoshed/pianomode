import { Lock } from "lucide-react";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { FREE_INCLUDES, FULL_ADDS } from "@/lib/free-tier";

/** Shown in place of a page that is part of the full version. */
export function UpgradeGate({ title }: { title?: string }) {
  return (
    <section aria-labelledby="gate-title" className="mx-auto max-w-xl rounded-2xl border border-line bg-surface p-6 text-center sm:p-8">
      <span aria-hidden className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
        <Lock className="h-6 w-6" />
      </span>
      <h2 id="gate-title" className="mt-4 text-xl font-bold">
        {title ? `${title} is part of the full version` : "This is part of the full version"}
      </h2>
      <p className="mt-2 text-muted">You are on the free version, which is a taste of the app. Subscribe to unlock all of it.</p>
      <div className="mt-5 grid gap-4 text-left text-sm sm:grid-cols-2">
        <div>
          <p className="font-semibold">Free, always</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted">{FREE_INCLUDES.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
        <div>
          <p className="font-semibold">Full version adds</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted">{FULL_ADDS.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/subscription?reason=free_tier" className={buttonStyles({ size: "lg" })}>See plans</Link>
        <Link href="/piano" className={buttonStyles({ variant: "secondary", size: "lg" })}>Back to the piano</Link>
      </div>
    </section>
  );
}
