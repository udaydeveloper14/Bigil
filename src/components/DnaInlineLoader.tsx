/**
 * Compact, fast DNA helix particle loader for in-app loading states
 * (lazy chunks, AI Finance Master thinking, syncing).
 * Intentionally smaller and quieter than the full-screen cold-start opening splash.
 */
export function DnaInlineLoader({
  label,
  size = 'md',
}: {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dots = size === 'sm' ? 5 : size === 'lg' ? 8 : 6;
  const height = size === 'sm' ? 20 : size === 'lg' ? 38 : 28;
  const dotSize = size === 'sm' ? 5 : size === 'lg' ? 7 : 6;

  return (
    <div className="inline-flex flex-col items-center justify-center gap-2.5" role="status" aria-live="polite">
      <div
        className="flex items-center gap-1.5"
        style={{ height }}
        aria-hidden="true"
      >
        {Array.from({ length: dots }).map((_, i) => (
          <div key={i} className="relative h-full flex items-center justify-center" style={{ width: dotSize + 2 }}>
            <span
              className="dna-dot-top absolute rounded-full bg-[var(--accent)]"
              style={{
                width: dotSize,
                height: dotSize,
                animationDelay: `${i * -0.18}s`,
              }}
            />
            <span
              className="dna-dot-bottom absolute rounded-full bg-[var(--positive-fill)]"
              style={{
                width: dotSize,
                height: dotSize,
                animationDelay: `${i * -0.18}s`,
              }}
            />
          </div>
        ))}
      </div>
      {label && <span className="text-xs font-medium text-[var(--text-muted)]">{label}</span>}
    </div>
  );
}
