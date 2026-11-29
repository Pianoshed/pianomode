export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`ks-shimmer rounded-md bg-surface-2 ${className}`} />;
}
