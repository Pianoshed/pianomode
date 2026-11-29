import { Hand } from "lucide-react";

export type HandSide = "L" | "R";

/** A hand icon that points the right way: viewed from above (as a player sees their own hands),
 *  the right hand has its thumb on the left and the left hand is the mirror image. */
export function HandIcon({ side, className = "h-4 w-4" }: { side: HandSide; className?: string }) {
  return <Hand aria-hidden className={`${className} ${side === "L" ? "-scale-x-100" : ""}`} strokeWidth={2.1} />;
}

/** "Left hand" / "Right hand" pill: icon + text + colour, so the hand is never told by colour alone. */
export function HandBadge({ side, className = "" }: { side: HandSide; className?: string }) {
  return (
    <span className={`ks-hand-chip ${side === "L" ? "ks-hand-left" : "ks-hand-right"} ${className}`}>
      <HandIcon side={side} className="h-3.5 w-3.5" />
      {side === "L" ? "Left hand" : "Right hand"}
    </span>
  );
}

/** The two legend rows used under the keyboards. Drop inside a <ul>. */
export function HandLegendItems() {
  return (
    <>
      <li><HandBadge side="L" /></li>
      <li><HandBadge side="R" /></li>
    </>
  );
}
