import { prisma } from "@/lib/prisma";
import { formatMoney, formatDate } from "@/lib/format";
import { recordLoanAction, repayLoanAction } from "@/app/actions/loans";

export default async function LoansPage() {
  const [loans, accounts] = await Promise.all([
    prisma.loan.findMany({
      include: {
        lenderAccount: true,
        borrowerAccount: true,
        entries: { orderBy: { date: "desc" }, take: 5 },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.account.findMany({ include: { owner: true }, orderBy: [{ ownerId: "asc" }, { sortOrder: "asc" }] }),
  ]);

  const open = loans.filter((l) => Math.abs(l.outstanding) > 1);
  const settled = loans.filter((l) => Math.abs(l.outstanding) <= 1 && l.entries.length > 0);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-lg font-semibold text-[var(--ink-primary)]">Loans between accounts</h1>
      <p className="mt-1 text-sm text-[var(--ink-secondary)]">
        For the &quot;we used some savings to cover a gap&quot; months — record it here so
        it&apos;s remembered as owed, not just a transfer that&apos;s easy to lose track of.
      </p>

      {open.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Owed right now</h2>
          <div className="mt-3 flex flex-col gap-3">
            {open.map((loan) => (
              <div key={loan.id} className="rounded-xl border border-[var(--status-warning)] bg-[var(--surface)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm text-[var(--ink-primary)]">
                    <span className="font-medium">{loan.borrowerAccount.nickname}</span> owes{" "}
                    <span className="font-medium">{loan.lenderAccount.nickname}</span>
                  </p>
                  <p className="text-lg font-semibold text-[var(--status-warning)]">
                    {formatMoney(loan.outstanding)}
                  </p>
                </div>
                {loan.note && <p className="mt-1 text-xs text-[var(--ink-muted)]">{loan.note}</p>}
                <form action={repayLoanAction} className="mt-3 flex items-center gap-2">
                  <input type="hidden" name="loanId" value={loan.id} />
                  <input type="hidden" name="date" value={new Date().toISOString().slice(0, 10)} />
                  <input
                    type="number"
                    name="amount"
                    step="0.01"
                    min="0"
                    max={loan.outstanding}
                    defaultValue={loan.outstanding}
                    className="w-32 rounded-lg border border-[var(--border)] bg-transparent px-2 py-1.5 text-sm text-[var(--ink-primary)]"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] px-3 py-1.5 text-sm font-medium hover:opacity-90"
                  >
                    Reimburse
                  </button>
                </form>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Record a loan</h2>
        <form action={recordLoanAction} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
            From (the account covering it)
            <select
              name="lenderAccountId"
              required
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
            >
              <option value="" disabled>
                Choose an account
              </option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.owner.name} — {a.nickname}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
            To (the account that needed it)
            <select
              name="borrowerAccountId"
              required
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
            >
              <option value="" disabled>
                Choose an account
              </option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.owner.name} — {a.nickname}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
            Amount (₹)
            <input
              type="number"
              name="amount"
              step="0.01"
              min="0"
              required
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
            Date
            <input
              type="date"
              name="date"
              required
              defaultValue={new Date().toISOString().slice(0, 10)}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)] sm:col-span-2">
            Note (optional)
            <input
              type="text"
              name="note"
              placeholder="e.g. covered rent while Jim's salary was late"
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </label>
          <button
            type="submit"
            className="mt-2 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] px-4 py-2 text-sm font-medium hover:opacity-90 sm:col-span-2"
          >
            Record loan
          </button>
        </form>
      </section>

      {settled.length > 0 && (
        <section className="mt-8 pb-12">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Settled up</h2>
          <div className="mt-3 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            {settled.map((loan) => (
              <div key={loan.id} className="flex items-center justify-between p-3 text-sm">
                <p className="text-[var(--ink-secondary)]">
                  {loan.borrowerAccount.nickname} ↔ {loan.lenderAccount.nickname}
                </p>
                <p className="text-xs text-[var(--ink-muted)]">
                  Last activity {formatDate(loan.entries[0].date)}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
