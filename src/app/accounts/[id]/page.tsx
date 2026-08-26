import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAccountBalance } from "@/lib/balances";
import { formatMoney, formatDate } from "@/lib/format";
import { ACCOUNT_PURPOSES, type AccountPurpose } from "@/lib/constants";
import { EnvelopeBar } from "@/components/envelope-bar";
import { StatTile } from "@/components/stat-tile";
import { OpeningBalanceForm } from "./opening-balance-form";
import { deleteTransactionAction } from "@/app/actions/transactions";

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
      envelopes: true,
      transactions: {
        include: { category: true },
        orderBy: { date: "desc" },
        take: 50,
      },
    },
  });
  if (!account) notFound();

  const balance = await getAccountBalance(id);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <Link href="/accounts" className="text-xs text-[var(--series-1)] underline">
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
          className="whitespace-nowrap rounded-lg bg-[var(--series-1)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
        >
          + Transaction
        </Link>
      </div>

      <div className="mt-4">
        <StatTile label="Current balance" value={formatMoney(balance)} />
      </div>

      {account.envelopes.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Envelopes in this account</h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {account.envelopes.map((e) => (
              <EnvelopeBar
                key={e.id}
                name={e.name}
                accountNickname={account.nickname}
                current={e.currentAmount}
                target={e.targetAmount}
              />
            ))}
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
