import type { Example } from "@/lib/lessons/api";
import { exampleBeats, rollNotes } from "@/lib/lessons/lesson";

const W = 640;
const PAD = 6;
const LEFT = "rgb(var(--c-left))";
const RIGHT = "rgb(var(--c-right))";

/** A small piano roll of an example: time runs left to right, pitch bottom to top. Notes are
 *  coloured by hand with the same two colours the keyboard and the MIDI studio use (left, right), and
 *  a key says which is which. The notes of the part that is selected or sounding are drawn solid; the
 *  rest are faded. Bar lines follow the time signature. */
export function ExampleRoll({ example, activeItem, playhead = null }: { example: Example; activeItem: number; playhead?: number | null }) {
  const notes = rollNotes(example);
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
  const lefts = notes.filter((n) => n.hand === "L").length;
  const rights = notes.length - lefts;
  return (
    <div className="mt-3">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Piano roll: ${lefts} left-hand and ${rights} right-hand notes over ${Math.max(1, Math.round(total / bar))} bars`} className="w-full rounded-lg border border-line bg-surface-2">
        {lines.map((b) => <line key={b} x1={x(b)} x2={x(b)} y1={PAD} y2={H - PAD} stroke="currentColor" strokeOpacity={0.18} />)}
        {notes.map((n, i) => (
          <rect
            key={i} x={x(n.start)} y={y(n.midi)} width={Math.max(2, x(n.start + n.length) - x(n.start) - 1)} height={Math.max(2, rowH - 1)} rx={1.5}
            fill={n.hand === "L" ? LEFT : RIGHT} opacity={n.item === activeItem ? 1 : 0.35}
          />
        ))}
        {playhead !== null && playhead >= 0 && playhead <= total ? <line x1={x(playhead)} x2={x(playhead)} y1={PAD} y2={H - PAD} stroke="rgb(var(--c-accent))" strokeWidth={2} /> : null}
      </svg>
      <p className="mt-1 flex gap-4 text-xs text-muted" aria-hidden>
        {lefts > 0 ? <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm" style={{ background: LEFT }} />Left hand</span> : null}
        {rights > 0 ? <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm" style={{ background: RIGHT }} />Right hand</span> : null}
      </p>
    </div>
  );
}
