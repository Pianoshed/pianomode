import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Brand } from "@/components/Brand";
import { MobileBar } from "@/components/MobileBar";
import { NavList } from "@/components/NavList";
import { SignOutButton } from "@/components/SignOutButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Notice } from "@/components/ui/Notice";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { SubscribeButton } from "@/components/billing/SubscribeButton";
import { FreeBanner } from "@/components/billing/FreeBanner";
import { TierProvider } from "@/components/billing/TierContext";
import { getBillingStatus } from "@/lib/billing/server";
import { isFreeTier, subscribeLabel } from "@/lib/billing/format";
import { navSectionsFor } from "@/lib/nav";
import { getCurrentUser } from "@/lib/user";

export async function AppShell({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const sections = navSectionsFor(user);
  const status = await getBillingStatus();
  const subscribe = subscribeLabel(status);
  const free = isFreeTier(status);

  return (
    <TierProvider tier={free ? "free" : "full"}>
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-fg"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-line bg-bg p-4 lg:flex">
        <Brand />
        <NavList sections={sections} />
        {subscribe ? <SubscribeButton label={subscribe} /> : null}
        <div className="mt-auto space-y-3">
          <LegalLinks className="px-1" />
          <SignOutButton name={user.name} />
          <ThemeToggle />
        </div>
      </aside>
      <div className="min-w-0">
        <MobileBar sections={sections} userName={user.name} subscribe={subscribe} />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-10 sm:py-14 lg:px-14">
          {user.twoFactorSetupNeeded ? (
            <div className="mb-6">
              <Notice tone="error">
                Your administrator role needs two-factor sign-in before admin tools open.{" "}
                <Link href="/settings" className="underline underline-offset-4">Turn it on in Account Settings</Link>
              </Notice>
            </div>
          ) : null}
          {free ? <FreeBanner /> : null}
          {children}
        </main>
      </div>
    </div>
    </TierProvider>
  );
}
