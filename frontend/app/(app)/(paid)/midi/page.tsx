import type { Metadata } from "next";
import { MidiStudio } from "@/components/midi/MidiStudio";
import { PageHeader } from "@/components/PageHeader";
import { findNavItem } from "@/lib/nav";
import { PAGE_INFO } from "@/components/pageInfo";

export const metadata: Metadata = { title: "MIDI Studio" };

const ID = /^[0-9a-f-]{36}$/i;

export default async function MidiPage({ searchParams }: { searchParams: Promise<{ project?: string; score?: string }> }) {
  const item = findNavItem("midi");
  const { project, score } = await searchParams;
  return (
    <>
      <PageHeader title={item?.label ?? "MIDI Studio"} description={item?.summary} info={PAGE_INFO.midi} />
      <MidiStudio projectId={project && ID.test(project) ? project : undefined} scoreId={score && /^[a-z0-9-]{3,80}$/.test(score) ? score : undefined} />
    </>
  );
}
