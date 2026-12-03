import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { VerifyPayment } from "@/components/billing/VerifyPayment";
import { Notice } from "@/components/ui/Notice";
import { isValidReference } from "@/lib/billing/redirect";

// The payment reference is in this page's address, so it must not travel in a Referer header or be indexed.
export const metadata: Metadata = { title: "Payment", referrer: "no-referrer", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const sp = await searchParams;
  const candidate = sp.reference ?? sp.trxref;
  const reference = isValidReference(candidate) ? candidate : undefined;
  return (
    <>
      <PageHeader title="Payment" />
      <div className="max-w-xl">
        {reference ? (
          <VerifyPayment reference={reference} />
        ) : (
          <Notice tone="error">
            No payment was found in this link. <Link href="/subscription" className="underline underline-offset-4">Back to Subscription</Link>
          </Notice>
        )}
      </div>
    </>
  );
}
