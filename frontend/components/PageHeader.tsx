import type { PageInfo } from "@/components/pageInfo";
import { Tip } from "@/components/ui/Helper";
import { LevelTag, TopicTag } from "@/components/ui/Tags";

export function PageHeader({ title, description, info }: { title: string; description?: string; info?: PageInfo }) {
  const text = info?.description ?? description;
  return (
    <header className="ks-rise mb-8">
      {info ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <LevelTag level={info.level} />
          {info.tags.map((t) => <TopicTag key={t}>{t}</TopicTag>)}
        </div>
      ) : null}
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
      {text ? <p className="mt-2 max-w-[60ch] text-muted">{text}</p> : null}
      {info?.tip ? <Tip title="Getting started" className="ks-rise ks-d2 mt-4">{info.tip}</Tip> : null}
    </header>
  );
}
