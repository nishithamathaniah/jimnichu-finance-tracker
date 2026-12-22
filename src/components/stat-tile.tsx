export function StatTile({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="card-shadow rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-[var(--ink-muted)]">
        {label}
      </p>
      <p className="font-display mt-1.5 text-3xl font-medium tracking-tight text-[var(--ink-primary)]">
        {value}
      </p>
      {sub && <p className="mt-1 text-xs text-[var(--ink-secondary)]">{sub}</p>}
    </div>
  );
}
