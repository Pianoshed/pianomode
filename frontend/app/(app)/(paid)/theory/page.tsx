import type { Metadata } from "next";
import { Suspense } from "react";
import { TheoryPractice } from "@/components/theory/TheoryPractice";
import { PageHeader } from "@/components/PageHeader";
import { findNavItem } from "@/lib/nav";
import { PianoLoader } from "@/components/ui/PianoLoader";
import { PAGE_INFO } from "@/components/pageInfo";

export const metadata: Metadata = { title: "Music Theory" };

export default function TheoryPage() {
  const item = findNavItem("theory");
  return (
    <>
      <PageHeader title={item?.label ?? "Music Theory"} description={item?.summary} info={PAGE_INFO.theory} />
      <Suspense fallback={<PianoLoader label="Loading exercises" />}>
        <TheoryPractice />
      </Suspense>
    </>
  );
}
