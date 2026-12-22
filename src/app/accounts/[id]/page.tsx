import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAccountBalance } from "@/lib/balances";
import { formatMoney, formatDate } from "@/lib/format";
import { ACCOUNT_PURPOSES, type AccountPurpose } from "@/lib/constants";
import { CategoryBreakdown, type BreakdownItem } from "@/components/category-breakdown";
import { StatTile } from "@/components/stat-tile";
import { OpeningBalanceForm } from "./opening-balance-form";
import { deleteTransactionAction } from "@/app/actions/transactions";

function dueNote(nextDueDate: Date): string {
  const days = Math.ceil((nextDueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (days < 0) return "posting soon";
  if (days === 0) return "due today";
  if (days === 1) return "due tomorrow";
  return `due in ${days} days`;
}

// Accounts that exist purely to receive salary and sweep it straight
// out, or a single-purpose long-term account, have nothing to break
// down — showing the plain balance is clearer than an empty section.
const REMAINDER_LABEL: Record<string, string> = {
  SPENDING: "Not yet spent on a budgeted category this month",
  RESERVE: "Beyond the Emergency Fund + Buffer targets",
  LONG_TERM_SAVINGS: "Not yet assigned to a goal",
  BILLS_RESERVE: "Beyond what's earmarked for the periodic bills below",
};

export default async function AccountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const account = await prisma.account.findUnique({
    where: { id },
    include: {
      owner: true,
      envelopes: {
        orderBy: { sortOrder: "asc" },
        include: { recurringRules: { where: { isActive: true }, take: 1 } },
      },
      transactions: {
        include: { category: true },
        orderBy: { date: "desc" },
        take: 50,
      },
    },
  });
  if (!account) notFound();

  const balance = await getAccountBalance(id);
  const remainderLabel = REMAINDER_LABEL[account.purpose];
  const items: BreakdownItem[] = account.envelopes.map((e) => {
    const rule = e.recurringRules[0];
    return {
      id: e.id,
      name: e.name,
      amount: e.currentAmount,
      note: rule ? dueNote(rule.nextDueDate) : undefined,
    };
  });
  const remainder = balance - items.reduce((s, i) => s + i.amount, 0);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <Link href="/accounts" className="text-xs text-[var(--accent)] underline">
        ← All accounts
      </Link>
      <div className="mt-2 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-[var(--ink-primary)]">{account.nickname}</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            {account.owner.name} · {account.bankName} ·{" "}
            {ACCOUNT_PURPOSES[account.purpose as AccountPurpose] ?? account.purpose}
          </p>
        </div>
        <Link
          href={`/transactions/new?accountId=${account.id}`}
          className="whitespace-nowrap rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] px-3 py-1.5 text-sm font-medium hover:opacity-90"
        >
          + Transaction
        </Link>
      </div>

      <div className="mt-4">
        <StatTile label="Account balance" value={formatMoney(balance)} />
      </div>

      {remainderLabel && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            What this money is for
          </h2>
          <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <CategoryBreakdown
              items={items}
              remainderLabel={remainderLabel}
              remainderAmount={remainder}
              total={balance}
            />
          </div>
        </section>
      )}

      <section className="mt-6">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
          Set / correct opening balance
        </h2>
        <p className="mt-1 text-xs text-[var(--ink-secondary)]">
          Use this whenever a bank statement gives you a trusted balance &quot;as of&quot; a date —
          every transaction from that date forward layers on top of it.
        </p>
        <OpeningBalanceForm
          accountId={account.id}
          openingBalance={account.openingBalance}
          openingDate={account.openingDate.toISOString().slice(0, 10)}
        />
      </section>

      <section className="mt-8 pb-12">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Transactions</h2>
        <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-xs uppercase tracking-wide text-[var(--ink-muted)]">
                <th className="px-4 py-2 font-medium">Date</th>
                <th className="px-4 py-2 font-medium">Category</th>
                <th className="px-4 py-2 font-medium">Description</th>
                <th className="px-4 py-2 text-right font-medium">Amount</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {account.transactions.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-[var(--ink-muted)]">
                    No transactions yet.
                  </td>
                </tr>
              )}
              {account.transactions.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-2 tabular-nums text-[var(--ink-secondary)]">
                    {formatDate(t.date)}
                  </td>
                  <td className="px-4 py-2 text-[var(--ink-secondary)]">
                    {t.category?.name ?? "—"}
                    {t.isCustodial && (
                      <span className="ml-1 rounded bg-[var(--border)] px-1 text-[10px]">
                        custodial
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-[var(--ink-secondary)]">{t.description ?? "—"}</td>
                  <td
                    className={`px-4 py-2 text-right tabular-nums ${
                      t.direction === "OUT" ? "text-[var(--status-critical)]" : "text-[var(--status-good)]"
                    }`}
                  >
                    {t.direction === "OUT" ? "-" : "+"}
                    {formatMoney(t.amount, true)}
                  </td>
                  <td className="px-2 py-2 text-right">
                    <form action={deleteTransactionAction}>
                      <input type="hidden" name="id" value={t.id} />
                      <input type="hidden" name="accountId" value={account.id} />
                      <button
                        type="submit"
                        className="text-xs text-[var(--ink-muted)] hover:text-[var(--status-critical)]"
                      >
                        Delete
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
