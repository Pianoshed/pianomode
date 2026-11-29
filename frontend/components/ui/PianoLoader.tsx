/** Seven bars rising in a wave, like keys being played one after another. */
export function PianoLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 text-sm text-muted">
      <span aria-hidden className="ks-loader">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} style={{ animationDelay: `${i * 90}ms` }} />)}
      </span>
      <span>{label}…</span>
    </div>
  );
}

/** A small spinner for buttons: <Spinner /> next to the label while work is in progress. */
export function Spinner({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`ks-spinner ${className}`} />;
}
