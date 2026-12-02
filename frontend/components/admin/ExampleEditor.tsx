"use client";

import { useRef, useState } from "react";
import { buttonStyles } from "@/components/ui/button";
import { EXAMPLE_FIELDS, type ExampleForm, type FieldDef, meterOfVamp } from "@/lib/lessons/admin";
import type { ExampleType } from "@/lib/lessons/api";
import { type Clip, readClip } from "@/lib/lessons/midiClip";
import { MidiError } from "@/lib/midi/smf";

const field = "min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm focus-visible:outline-2 focus-visible:outline-accent";
export const EXAMPLE_TYPES: { type: ExampleType; label: string }[] = [
  { type: "sequence", label: "Progression (chords with a groove)" },
  { type: "midi", label: "MIDI clip (upload a .mid file)" },
  { type: "voicing", label: "Voicing (drop 2, quartal, rootless...)" },
  { type: "chord", label: "One chord" },
  { type: "scale", label: "Scale" },
  { type: "interval", label: "Interval" },
];

function Label({ text, children, hint }: { text: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium">{text}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

/** What an uploaded clip came to, in words the author can check before saving. */
export const clipText = (c: Clip["summary"], tempo: number, ts: number[]): string =>
  `${c.notes} notes, ${c.bars} ${c.bars === 1 ? "bar" : "bars"} of ${ts[0]}/${ts[1]} at ${tempo} BPM, ${c.moments} parts` +
  (c.trimmed ? ". The file was longer than a lesson example can be, so the end was left off" : "");

/** One lesson example. Progressions and voicings are typed as chord symbols plus how they should
 *  sound; a MIDI clip is read from a .mid file on this device. The engine builds every part, so
 *  the preview shows exactly what a learner will get. */
export function ExampleEditor({ ex, onChange, onRemove }: { ex: ExampleForm; onChange: (patch: Partial<ExampleForm>) => void; onRemove: () => void }) {
  const [clipInfo, setClipInfo] = useState<string | null>(null);
  const [clipError, setClipError] = useState<string | null>(null);
  const [tracks, setTracks] = useState<{ index: number; label: string; notes: number }[]>([]);
  const [track, setTrack] = useState<string>("");
  const [bars, setBars] = useState("16");
  const file = useRef<File | null>(null);
  const input = useRef<HTMLInputElement | null>(null);

  const set = (key: string, value: string) => {
    const fields = { ...ex.fields, [key]: value };
    // A groove is written for one time signature, so choosing one sets it (the engine would refuse a mismatch).
    if (key === "vamp" && value) {
      const m = meterOfVamp(value);
      if (m) fields.time_signature = m;
      delete fields.pattern;
    }
    if (key === "pattern" && value && value !== "block") delete fields.vamp;
    onChange({ fields });
  };

  const load = async (f: File, trackIndex: string, maxBars: string) => {
    setClipError(null);
    try {
      const { clip, tracks: t } = await readClip(f, { track: trackIndex === "" ? null : Number(trackIndex), maxBars: Number(maxBars) || 16 });
      setTracks(t);
      setClipInfo(clipText(clip.summary, clip.tempo, clip.time_signature));
      onChange({
        fields: { ...ex.fields, notes: clip.notes.join(" "), tempo: String(clip.tempo), time_signature: `${clip.time_signature[0]}/${clip.time_signature[1]}` },
      });
    } catch (e) {
      setClipInfo(null);
      setClipError(e instanceof MidiError ? e.message : "This file could not be read as MIDI.");
    }
  };

  const renderField = (fd: FieldDef) => (
    <Label key={fd.key} text={fd.label} hint={fd.help}>
      {fd.options ? (
        <select className={field} value={ex.fields[fd.key] ?? ""} onChange={(e) => set(fd.key, e.target.value)}>
          {fd.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : (
        <input className={`${field} font-mono`} placeholder={fd.hint} value={ex.fields[fd.key] ?? ""} onChange={(e) => set(fd.key, e.target.value)} />
      )}
    </Label>
  );

  const hasNotes = Boolean(ex.fields.notes);
  return (
    <div className="space-y-3 rounded-lg bg-surface-2 p-3">
      <div className="flex flex-wrap items-end gap-3">
        <Label text="Example type">
          <select className={`${field} w-72 max-w-full`} value={ex.type} onChange={(e) => { onChange({ type: e.target.value as ExampleType, fields: {} }); setClipInfo(null); setClipError(null); }}>
            {EXAMPLE_TYPES.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
          </select>
        </Label>
        <button type="button" className={buttonStyles({ variant: "secondary" })} onClick={onRemove}>Remove example</button>
      </div>

      {ex.type === "midi" ? (
        <div className="space-y-3 rounded-lg border border-dashed border-line p-3">
          <Label text="MIDI file (.mid)" hint="A short clip of a few bars. It is read on this device; only the notes are saved with the lesson. Drums are ignored.">
            <input
              ref={input} type="file" accept=".mid,.midi,audio/midi,audio/x-midi" className={field}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) { file.current = f; setTrack(""); void load(f, "", bars); } }}
            />
          </Label>
          {tracks.length > 1 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Label text="Use track">
                <select className={field} value={track} onChange={(e) => { setTrack(e.target.value); if (file.current) void load(file.current, e.target.value, bars); }}>
                  <option value="">All pitched tracks</option>
                  {tracks.map((t) => <option key={t.index} value={t.index}>{t.label} ({t.notes} notes)</option>)}
                </select>
              </Label>
              <Label text="Longest clip (bars)">
                <select className={field} value={bars} onChange={(e) => { setBars(e.target.value); if (file.current) void load(file.current, track, e.target.value); }}>
                  {["2", "4", "8", "16", "32"].map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </Label>
            </div>
          ) : null}
          {clipInfo ? <p role="status" className="text-sm">{clipInfo}.</p> : null}
          {!clipInfo && hasNotes ? <p className="text-sm text-muted">A clip is already saved with this example. Choose a file to replace it.</p> : null}
          {clipError ? <p role="alert" className="text-sm text-danger">{clipError}</p> : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{EXAMPLE_FIELDS[ex.type].map(renderField)}</div>
      <Label text="Caption (what the learner should notice)">
        <input className={field} value={ex.caption} onChange={(e) => onChange({ caption: e.target.value })} required maxLength={200} />
      </Label>
    </div>
  );
}
