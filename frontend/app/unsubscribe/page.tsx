import type { Metadata } from "next";
import { Brand } from "@/components/Brand";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { UnsubscribeForm } from "./UnsubscribeForm";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

/** Opened from the link in a marketing email. Works whether or not the person is signed in. */
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6 py-6 sm:px-8">
      <header><Brand href="/" /></header>
      <main className="flex flex-1 items-center justify-center py-10">
        <div className="w-full max-w-md rounded-xl border border-line bg-surface p-6">
          <h1 className="mb-4 text-xl font-semibold">Unsubscribe</h1>
          <UnsubscribeForm token={token ?? ""} />
        </div>
      </main>
      <footer><LegalLinks /></footer>
    </div>
  );
}
