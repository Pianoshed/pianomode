import type { Metadata } from "next";
import { ScoreLibrary } from "@/components/scores/ScoreLibrary";
import { PageHeader } from "@/components/PageHeader";
import { findNavItem } from "@/lib/nav";
import { PAGE_INFO } from "@/components/pageInfo";

export const metadata: Metadata = { title: "Score Library" };

export default function ScoresPage() {
  const item = findNavItem("scores");
  return (
    <>
      <PageHeader title={item?.label ?? "Score Library"} description={item?.summary} info={PAGE_INFO.scores} />
      <ScoreLibrary />
    </>
  );
}
