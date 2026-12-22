import { formatMoney } from "@/lib/format";

export function EnvelopeBar({
  name,
  accountNickname,
  current,
  target,
}: {
  name: string;
  accountNickname: string;
  current: number;
  target: number | null;
}) {
  const pct = target && target > 0 ? Math.min(100, (current / target) * 100) : null;

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-[var(--ink-primary)]">{name}</p>
        <p className="text-xs text-[var(--ink-muted)]">{accountNickname}</p>
      </div>
      <p className="mt-2 text-lg font-semibold text-[var(--ink-primary)]">
        {formatMoney(current)}
        {target ? (
          <span className="text-sm font-normal text-[var(--ink-muted)]"> / {formatMoney(target)}</span>
        ) : null}
      </p>
      {pct !== null && (
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--gridline)]">
          <div
            className="h-full rounded-full bg-[var(--ink-primary)]"
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}
