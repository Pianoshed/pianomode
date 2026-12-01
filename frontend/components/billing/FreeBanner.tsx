import Link from "next/link";
import { Notice } from "@/components/ui/Notice";

/** One line at the top of every page for people on the free version. */
export function FreeBanner() {
  return (
    <div className="mb-6">
      <Notice>
        You are on the free version: the Interactive Piano, the first lessons and a few starter progressions.{" "}
        <Link href="/subscription?reason=free_tier" className="font-semibold underline underline-offset-4">Unlock everything</Link>
      </Notice>
    </div>
  );
}
