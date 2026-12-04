import type { PageInfo } from "@/components/pageInfo";
import { Tip } from "@/components/ui/Helper";
import { LevelTag, TopicTag } from "@/components/ui/Tags";

export function PageHeader({ title, description, info }: { title: string; description?: string; info?: PageInfo }) {
    return (
    <header className="ks-rise mb-10 sm:mb-12">
      {info ? (
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <LevelTag level={info.level} />
          {info.tags.map((t) => <TopicTag key={t}>{t}</TopicTag>)}
        </div>
      ) : null}
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
      {description ? <p className="mt-3 max-w-[62ch] text-base leading-relaxed text-muted">{description}</p> : null}
      {info?.tip ? <Tip title="Getting started" className="ks-rise ks-d2 mt-6">{info.tip}</Tip> : null}
    </header>
  );
}
