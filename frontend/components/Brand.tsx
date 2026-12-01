import Link from "next/link";

/** The MyPianoBuddy mark: an aubergine tile with a keyboard, a gold swoosh and a gold note.
 *  The same artwork as the brand kit's icon, so it stays crisp at any size. */
export function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 512 512" className={className} focusable="false">
      <rect width="512" height="512" rx="112" fill="#241044" />
      <path d="M98 309 C137 222 236 153 345 165 C392 170 417 203 398 236 C383 263 354 265 330 251" fill="none" stroke="#D6AD62" strokeWidth="20" strokeLinecap="round" />
      <rect x="92" y="254" width="328" height="156" rx="24" fill="#F7F3EB" />
      <g fill="#241044">
        <rect x="143" y="254" width="43" height="97" rx="8" />
        <rect x="211" y="254" width="43" height="97" rx="8" />
        <rect x="279" y="254" width="43" height="97" rx="8" />
        <rect x="347" y="254" width="43" height="97" rx="8" />
      </g>
      <path d="M100 438 Q280 463 405 327" fill="none" stroke="#D6AD62" strokeWidth="16" strokeLinecap="round" />
      <circle cx="372" cy="135" r="27" fill="#D6AD62" />
      <path d="M372 135 L372 77 L409 65 L409 122" fill="none" stroke="#D6AD62" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="409" cy="122" r="23" fill="#D6AD62" />
    </svg>
  );
}

/** Mark plus wordmark. "MyPiano" follows the text colour (aubergine on light, ivory on dark);
 *  "Buddy" is brand gold, as in the brand kit's wordmark. */
export function Brand({ href = "/dashboard", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} aria-label="MyPianoBuddy" className={`ks-brand flex items-center gap-2.5 rounded-md ${className}`}>
      <BrandMark className="ks-brand-mark h-9 w-9 shrink-0" />
      <span className="text-xl font-bold tracking-[-0.035em]">
        MyPiano<span className="text-gold">Buddy</span>
      </span>
    </Link>
  );
}

/** The brand's tagline. */
export function Tagline({ className = "" }: { className?: string }) {
  return <p className={`text-xs font-semibold tracking-[0.22em] text-muted ${className}`}>LEARN · PRACTICE · PLAY</p>;
}
