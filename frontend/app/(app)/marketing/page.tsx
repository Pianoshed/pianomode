import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarketingAdmin } from "@/components/admin/MarketingAdmin";
import { PageHeader } from "@/components/PageHeader";
import { canAccess, findNavItem } from "@/lib/nav";
import { getCurrentUser } from "@/lib/user";

export const metadata: Metadata = { title: "Marketing Emails" };
export const dynamic = "force-dynamic";

export default async function MarketingPage() {
  const user = await getCurrentUser();
  const item = findNavItem("marketing");
  if (!item || !canAccess(item, user)) notFound(); // the API refuses non-admins as well
  return (
    <>
      <PageHeader title="Marketing Emails" description={item.summary} />
      <MarketingAdmin />
    </>
  );
}
