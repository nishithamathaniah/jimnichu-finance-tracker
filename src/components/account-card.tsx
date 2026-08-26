import Link from "next/link";
import { formatMoney } from "@/lib/format";
import { ACCOUNT_PURPOSES, type AccountPurpose } from "@/lib/constants";

export function AccountCard({
  id,
  bankName,
  nickname,
  ownerName,
  purpose,
  balance,
  isDormant,
  unallocated,
}: {
  id: string;
  bankName: string;
  nickname: string;
  ownerName: string;
  purpose: string;
  balance: number;
  isDormant: boolean;
  unallocated?: number;
}) {
  return (
    <Link
      href={`/accounts/${id}`}
      className="block rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[var(--series-1)]"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-[var(--ink-primary)]">{nickname}</p>
          <p className="text-xs text-[var(--ink-muted)]">
            {ownerName} · {bankName}
          </p>
        </div>
        {isDormant && (
          <span className="rounded-full bg-[var(--border)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
            Low activity
          </span>
        )}
      </div>
      <p className="mt-3 text-xl font-semibold text-[var(--ink-primary)]">
        {formatMoney(balance)}
      </p>
      <p className="mt-1 text-xs text-[var(--ink-secondary)]">
        {ACCOUNT_PURPOSES[purpose as AccountPurpose] ?? purpose}
      </p>
      {typeof unallocated === "number" && Math.abs(unallocated) > 1 && (
        <p className="mt-1 text-xs text-[var(--series-4)]">
          {formatMoney(unallocated)} unallocated to goals
        </p>
      )}
    </Link>
  );
}
