import { PianoLoader } from "@/components/ui/PianoLoader";
import { SlowHint } from "@/components/ui/SlowHint";
import { Skeleton } from "@/components/ui/Skeleton";

/** Shown the instant a progression page is tapped, while the page itself arrives. */
export default function Loading() {
  return (
    <div aria-busy="true" className="space-y-4">
      <div aria-hidden className="ks-topbar"><span /></div>
      <PianoLoader label="Loading progressions" />
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-52 sm:h-60" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <SlowHint>Still loading. A slow connection can take a few seconds; it will appear as soon as it arrives.</SlowHint>
    </div>
  );
}
