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
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-[var(--ink-muted)]">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold text-[var(--ink-primary)]">
        {value}
      </p>
      {sub && <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{sub}</p>}
    </div>
  );
}
