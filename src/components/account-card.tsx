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
  availableToSpend,
}: {
  id: string;
  bankName: string;
  nickname: string;
  ownerName: string;
  purpose: string;
  balance: number;
  isDormant: boolean;
  // Balance minus whatever is already earmarked to an envelope in this
  // account (a bill reserve, a goal). Pass this for every account that
  // has envelopes — omit it only for accounts with none.
  availableToSpend?: number;
}) {
  const earmarked = typeof availableToSpend === "number" ? balance - availableToSpend : 0;
  const hasEarmarked = Math.abs(earmarked) > 1;

  return (
    <Link
      href={`/accounts/${id}`}
      className="card-shadow block rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition hover:-translate-y-0.5 hover:border-[var(--ink-primary)]"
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

      {hasEarmarked ? (
        <>
          <p className="font-display mt-4 text-2xl font-medium tracking-tight text-[var(--ink-primary)]">
            {formatMoney(availableToSpend as number)}
          </p>
          <p className="text-[10px] uppercase tracking-wide text-[var(--ink-muted)]">
            Available to spend
          </p>
          <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
            {formatMoney(balance)} in the account · {formatMoney(earmarked)} already earmarked
          </p>
        </>
      ) : (
        <p className="font-display mt-4 text-2xl font-medium tracking-tight text-[var(--ink-primary)]">
          {formatMoney(balance)}
        </p>
      )}

      <p className="mt-2 text-xs text-[var(--ink-secondary)]">
        {ACCOUNT_PURPOSES[purpose as AccountPurpose] ?? purpose}
      </p>
    </Link>
  );
}
