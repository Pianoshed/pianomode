import type { Example } from "@/lib/lessons/api";
import { exampleBeats } from "@/lib/lessons/lesson";

const W = 640;
const PAD = 6;

/** A small piano roll of an example (used for uploaded MIDI clips): time runs left to right, pitch
 *  bottom to top, left hand notes in the second colour. The notes of the part that is selected or
 *  sounding are drawn solid; the rest are faded. Bar lines follow the time signature. */
export function ExampleRoll({ example, activeItem }: { example: Example; activeItem: number }) {
  const notes = example.comping?.length
    ? example.comping.map((n) => ({ midi: n.midi, start: n.start_beat, length: n.duration_beats, hand: n.hand, item: n.chord_index }))
    : example.play.flatMap((p) => p.notes.map((midi) => ({ midi, start: p.start, length: p.duration, hand: midi < 60 ? "L" : "R", item: p.item })));
  if (notes.length === 0) return null;
  const total = Math.max(example.meter?.total_beats ?? 0, exampleBeats(example), 1);
  const low = Math.min(...notes.map((n) => n.midi)) - 1;
  const high = Math.max(...notes.map((n) => n.midi)) + 1;
  const rows = Math.max(high - low + 1, 12);
  const rowH = Math.min(10, 150 / rows);
  const H = rows * rowH + PAD * 2;
  const x = (beat: number) => PAD + (beat / total) * (W - PAD * 2);
  const y = (midi: number) => PAD + (high - midi) * rowH;
  const bar = example.meter?.bar_beats ?? 4;
  const lines: number[] = [];
  for (let b = 0; b <= total + 1e-6; b += bar) lines.push(b);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Piano roll: ${notes.length} notes over ${Math.round(total / bar)} bars`} className="mt-3 w-full rounded-lg border border-line bg-surface-2">
      {lines.map((b) => <line key={b} x1={x(b)} x2={x(b)} y1={PAD} y2={H - PAD} stroke="currentColor" strokeOpacity={0.18} />)}
      {notes.map((n, i) => (
        <rect
          key={i} x={x(n.start)} y={y(n.midi)} width={Math.max(2, x(n.start + n.length) - x(n.start) - 1)} height={Math.max(2, rowH - 1)} rx={1.5}
          className={n.hand === "L" ? "fill-muted" : "fill-[rgb(var(--c-accent))]"} opacity={n.item === activeItem ? 1 : 0.35}
        />
      ))}
    </svg>
  );
}
