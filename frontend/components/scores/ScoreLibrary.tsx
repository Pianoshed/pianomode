"use client";

import { Download, FolderDown, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { selectClass } from "@/components/piano/shared";
import { Notice } from "@/components/ui/Notice";
import { LevelTag } from "@/components/ui/Tags";
import { buttonStyles } from "@/components/ui/button";
import { PianoAudio, type Playback } from "@/lib/piano/audio";
import { DEFAULT_PREFS, type Prefs, loadPrefs } from "@/lib/piano/prefs";
import { CATEGORIES, type Category, KEY_LIST, type Level, SCORES, type Score, scoreBars, scoreFileName, scoreNotes, scoreToMidi } from "@/lib/scores/catalog";
import { makeZip } from "@/lib/scores/zip";

const PAGE_SIZE = 40;
const SPEEDS = [0.5, 0.75, 1] as const;

function save(bytes: Uint8Array, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function ScoreLibrary() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "all">("all");
  const [level, setLevel] = useState<Level | "all">("all");
  const [key, setKey] = useState("all");
  const [page, setPage] = useState(0);
  const [playing, setPlaying] = useState<string | null>(null);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [problem, setProblem] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const audioRef = useRef<PianoAudio | null>(null);
  const pb = useRef<{ stop: () => void; timer: number } | null>(null);
  useEffect(() => setPrefs(loadPrefs(window.localStorage)), []);

  const filtered = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return SCORES.filter(
      (s) =>
        (category === "all" || s.category === category) &&
        (level === "all" || s.level === level) &&
        (key === "all" || s.keySlug === key) &&
        words.every((w) => `${s.title} ${s.category} ${s.tags.join(" ")}`.toLowerCase().includes(w)),
    );
  }, [query, category, level, key]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const shown = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  useEffect(() => setPage(0), [query, category, level, key]);

  const stop = useCallback(() => {
    if (pb.current) {
      window.clearTimeout(pb.current.timer);
      pb.current.stop();
      pb.current = null;
    }
    audioRef.current?.allNotesOff();
    setPlaying(null);
  }, []);
  useEffect(() => stop, [stop]);

  const preview = async (s: Score) => {
    if (playing === s.id) return stop();
    stop();
    const a = (audioRef.current ??= new PianoAudio());
    if (!(await a.resume())) return setProblem("This browser could not start sound.");
    setProblem(null);
    a.setVolume(prefs.volume);
    const ctx = a.context!;
    const handle = a.scheduleAt(ctx.currentTime + 0.1, scoreNotes(s, speed), prefs.layers);
    pb.current = { stop: handle.stop, timer: window.setTimeout(stop, handle.seconds * 1000 + 400) };
    setPlaying(s.id);
  };

  const exportAll = () => {
    const files = filtered.map((s) => ({ name: scoreFileName(s), data: scoreToMidi(s) }));
    save(makeZip(files), `scores-${category === "all" ? "all" : category.toLowerCase().replace(/[^a-z]+/g, "-")}-${files.length}.zip`, "application/zip");
  };

  return (
    <div className="space-y-5">
      <Notice>
        {SCORES.length.toLocaleString("en-US")} original practice scores, free to download and share. They are exercises written for this app, not transcriptions of published pieces. Preview one, download the .mid, or open it in the MIDI Studio, where you can slow it down and see every chord.
      </Notice>

      <section aria-label="Find a score" className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <label className="block text-sm sm:col-span-2 lg:col-span-1">
          <span className="mb-1.5 block font-medium">Search</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. ii–V–I, blues, dorian, B♭" className={selectClass} />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">Category</span>
          <select className={selectClass} value={category} onChange={(e) => setCategory(e.target.value as Category | "all")}>
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">Level</span>
          <select className={selectClass} value={level} onChange={(e) => setLevel(e.target.value as Level | "all")}>
            <option value="all">Any level</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">Key</span>
          <select className={selectClass} value={key} onChange={(e) => setKey(e.target.value)}>
            <option value="all">Any key</option>
            {KEY_LIST.map((k) => <option key={k.slug} value={k.slug}>{k.name}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">Preview speed</span>
          <select className={selectClass} value={speed} onChange={(e) => { stop(); setSpeed(Number(e.target.value) as (typeof SPEEDS)[number]); }}>
            {SPEEDS.map((s) => <option key={s} value={s}>{Math.round(s * 100)}%</option>)}
          </select>
        </label>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted" role="status">{filtered.length.toLocaleString("en-US")} score{filtered.length === 1 ? "" : "s"}</p>
        <button type="button" disabled={!filtered.length} onClick={exportAll} className={buttonStyles({ variant: "secondary" })}>
          <FolderDown aria-hidden className="h-4 w-4" /> Download these {filtered.length.toLocaleString("en-US")} as .zip
        </button>
      </div>
      {problem ? <Notice tone="error">{problem}</Notice> : null}

      <ul className="space-y-2">
        {shown.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-surface p-3.5">
            <div className="min-w-[14rem] flex-1">
              <h3 className="text-sm font-semibold">{s.title}</h3>
              <p className="mt-0.5 text-xs text-muted">
                {s.category} · {s.tempo} BPM · {scoreBars(s)} bars · 4/4 · {s.tags.filter(Boolean).join(" · ")}
              </p>
              <p className="mt-1 text-xs text-muted">{s.summary}</p>
            </div>
            <LevelTag level={s.level} compact />
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={playing === s.id} onClick={() => void preview(s)} className={buttonStyles({ variant: playing === s.id ? "primary" : "secondary" })} aria-label={`${playing === s.id ? "Stop" : "Preview"} ${s.title}`}>
                {playing === s.id ? <Pause aria-hidden className="h-4 w-4" /> : <Play aria-hidden className="h-4 w-4" />}
                {playing === s.id ? "Stop" : "Preview"}
              </button>
              <button type="button" onClick={() => save(scoreToMidi(s), scoreFileName(s), "audio/midi")} className={buttonStyles({ variant: "secondary" })} aria-label={`Download ${s.title} as a MIDI file`}>
                <Download aria-hidden className="h-4 w-4" /> .mid
              </button>
              <Link href={`/midi?score=${s.id}`} className={buttonStyles({ variant: "ghost" })}>Open in Studio</Link>
            </div>
          </li>
        ))}
      </ul>
      {!shown.length ? <p className="text-sm text-muted">Nothing matches. Try fewer words or clear a filter.</p> : null}

      {pages > 1 ? (
        <nav aria-label="Pages" className="flex items-center justify-center gap-3">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className={buttonStyles({ variant: "secondary" })}>Previous</button>
          <span className="text-sm text-muted">Page {page + 1} of {pages}</span>
          <button type="button" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} className={buttonStyles({ variant: "secondary" })}>Next</button>
        </nav>
      ) : null}
    </div>
  );
}
