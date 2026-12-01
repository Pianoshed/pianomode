import type { CSSProperties } from "react";

const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];
const BLACK_AFTER: Record<number, number> = { 0: 1, 1: 3, 3: 6, 4: 8, 5: 10 }; // white index -> pitch class

/**
 * Decorative piano keys (not the playable keyboard). `highlight` holds pitch classes (0 = C).
 * Used for the landing page; the real 88-key piano is a separate component.
 * Highlighted keys are brand gold. With `animate`, the keys drop in and then the chord's keys
 * light up left to right, like an arpeggio (once; reduced motion shows them still).
 */
export function KeyStrip({
  octaves = 1,
  highlight = [],
  className = "",
  animate = false,
}: {
  octaves?: number;
  highlight?: readonly number[];
  className?: string;
  /** Keys drop in, then the chord lights up. Used on the landing page only. */
  animate?: boolean;
}) {
  const whiteCount = octaves * 7;
  const w = 100 / whiteCount;
  /** Drop-in delay, and (for lit keys) the delay before lighting up, which sweeps left to right. */
  const timing = (x: number, base: number, lit: boolean): CSSProperties | undefined => {
    if (!animate) return undefined;
    const drop = `${Math.round(base)}ms`;
    return lit ? { animationDelay: `${drop}, ${Math.round(900 + x * 9)}ms` } : { animationDelay: drop };
  };
  const keys = [];
  for (let i = 0; i < whiteCount; i++) {
    const pc = WHITE_PCS[i % 7] as number;
    const lit = highlight.includes(pc);
    keys.push(
      <rect
        key={`w${i}`}
        x={i * w + 0.3}
        y={0}
        width={w - 0.6}
        height={100}
        rx={2}
        className={`${lit ? "fill-gold stroke-gold" : "fill-surface stroke-line"}${animate ? (lit ? " ks-key-lit" : " ks-key-in") : ""}`}
        style={timing(i * w, i * 45, lit)}
        strokeWidth={0.6}
      />,
    );
  }
  for (let i = 0; i < whiteCount; i++) {
    const pc = BLACK_AFTER[i % 7];
    if (pc === undefined) continue;
    const lit = highlight.includes(pc);
    keys.push(
      <rect
        key={`b${i}`}
        x={(i + 1) * w - w * 0.3}
        y={0}
        width={w * 0.6}
        height={62}
        rx={1.5}
        className={`${lit ? "fill-gold" : "fill-fg"}${animate ? (lit ? " ks-key-lit" : " ks-key-in") : ""}`}
        style={{ ...timing((i + 1) * w, 300 + i * 45, lit), ...(animate && lit ? ({ "--ks-from": "rgb(var(--c-fg))" } as CSSProperties) : {}) }}
      />,
    );
  }
  return (
    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className={className} focusable="false">
      {keys}
    </svg>
  );
}
