const RADIUS = 34;
const LENGTH = 2 * Math.PI * RADIUS;

/** A circle that fills to the share of marks scored. */
export function ScoreRing({ fraction, label, color }: { fraction: number; label: string; color: string }) {
  const filled = Math.max(0, Math.min(1, fraction));
  return (
    <div className="relative size-20 shrink-0">
      <svg viewBox="0 0 80 80" className="size-20 -rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={RADIUS} fill="none" strokeWidth="8" className="stroke-raised" />
        {filled > 0 && (
          <circle cx="40" cy="40" r={RADIUS} fill="none" strokeWidth="8" strokeLinecap="round" stroke={color}
            className="ring-fill" strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - filled)}
            style={{ "--ring-length": LENGTH } as React.CSSProperties} />
        )}
      </svg>
      <span className="absolute inset-0 grid place-items-center text-lg font-bold tabular-nums">{label}</span>
    </div>
  );
}
