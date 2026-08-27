import Link from "next/link";
import {
  getDashboardData,
  getCategorySpend,
  getMonthSummary,
  hasRecordedJimSalaryThisMonth,
  getOpenLoans,
} from "@/lib/queries";
import { formatMoney, formatDate } from "@/lib/format";
import { StatTile } from "@/components/stat-tile";
import { AccountCard } from "@/components/account-card";
import { EnvelopeBar } from "@/components/envelope-bar";
import { CategoryBreakdownChart } from "@/components/charts/category-breakdown-chart";
import { SyncOnLoad } from "@/components/sync-on-load";

export default async function DashboardPage() {
  const [
    { accounts, envelopes, balances, unallocated, upcoming, recent, netWorth },
    spend,
    summary,
    jimSalaryRecorded,
    openLoans,
  ] = await Promise.all([
    getDashboardData(),
    getCategorySpend(0),
    getMonthSummary(0),
    hasRecordedJimSalaryThisMonth(),
    getOpenLoans(),
  ]);

  const householdOps = accounts.find((a) => a.purpose === "HOUSEHOLD_OPS");

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <SyncOnLoad />

      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-[var(--ink-primary)]">Dashboard</h1>
        <div className="flex gap-2">
          <Link
            href="/transactions/new"
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--ink-primary)] hover:bg-[var(--border)]"
          >
            + Transaction
          </Link>
          <Link
            href="/transfers/new"
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--ink-primary)] hover:bg-[var(--border)]"
          >
            + Transfer
          </Link>
          <Link
            href="/income/jim-salary"
            className="rounded-lg bg-[var(--series-1)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
          >
            Record Jim&apos;s salary
          </Link>
        </div>
      </div>

      {!jimSalaryRecorded && (
        <div className="mt-4 rounded-xl border border-[var(--series-4)] bg-[var(--series-4)]/10 px-4 py-3 text-sm text-[var(--ink-primary)]">
          Jim&apos;s salary hasn&apos;t been recorded yet this month.{" "}
          <Link href="/income/jim-salary" className="font-medium text-[var(--series-1)] underline">
            Record it
          </Link>{" "}
          whenever it lands — no need to guess the date in advance.
        </div>
      )}

      {openLoans.length > 0 && (
        <div className="mt-4 flex flex-col gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm">
          <p className="font-medium text-[var(--ink-primary)]">Owed between accounts</p>
          {openLoans.map((loan) => (
            <p key={loan.id} className="text-[var(--ink-secondary)]">
              {loan.borrowerAccount.nickname} owes {loan.lenderAccount.nickname}{" "}
              <span className="font-medium text-[var(--series-4)]">{formatMoney(loan.outstanding)}</span>
            </p>
          ))}
          <Link href="/loans" className="text-xs text-[var(--series-1)] underline">
            Manage loans →
          </Link>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Net worth (all banks)" value={formatMoney(netWorth)} />
        <StatTile label="Income this month" value={formatMoney(summary.income)} />
        <StatTile label="Spent this month" value={formatMoney(summary.expense)} />
        <StatTile
          label="Available to spend (Household Ops)"
          value={householdOps ? formatMoney(unallocated[householdOps.id] ?? 0) : "—"}
          sub={
            householdOps && Math.abs((unallocated[householdOps.id] ?? 0) - (balances[householdOps.id] ?? 0)) > 1
              ? "after bill-reserve set-asides"
              : undefined
          }
        />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Accounts</h2>
        <p className="mt-1 text-xs text-[var(--ink-secondary)]">
          &quot;Available to spend&quot; already excludes money earmarked for bill reserves and
          goals in that account — it&apos;s the safe-to-spend number, not the raw balance.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((a) => (
            <AccountCard
              key={a.id}
              id={a.id}
              bankName={a.bankName}
              nickname={a.nickname}
              ownerName={a.owner.name}
              purpose={a.purpose}
              balance={balances[a.id] ?? 0}
              isDormant={a.isDormant}
              availableToSpend={unallocated[a.id]}
            />
          ))}
        </div>
      </section>

      <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Spend by category — this month
          </h2>
          <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <CategoryBreakdownChart data={spend.byGroup} />
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Upcoming recurring</h2>
          <div className="mt-3 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            {upcoming.length === 0 && (
              <p className="p-4 text-sm text-[var(--ink-muted)]">No recurring rules set up yet.</p>
            )}
            {upcoming.map((r) => (
              <div key={r.id} className="flex items-center justify-between p-3 text-sm">
                <div>
                  <p className="font-medium text-[var(--ink-primary)]">{r.name}</p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Due {formatDate(r.nextDueDate)} · {r.sourceAccount.nickname}
                  </p>
                </div>
                <p className="text-[var(--ink-secondary)]">{formatMoney(r.amount, true)}</p>
              </div>
            ))}
          </div>
          <Link href="/recurring" className="mt-2 inline-block text-xs text-[var(--series-1)] underline">
            Manage recurring rules →
          </Link>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Goals &amp; reserves</h2>
          <Link href="/envelopes" className="text-xs text-[var(--series-1)] underline">
            See all →
          </Link>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {envelopes.slice(0, 6).map((e) => (
            <EnvelopeBar
              key={e.id}
              name={e.name}
              accountNickname={e.account.nickname}
              current={e.currentAmount}
              target={e.targetAmount}
            />
          ))}
        </div>
      </section>

      <section className="mt-8 pb-12">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Recent transactions</h2>
        <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-xs uppercase tracking-wide text-[var(--ink-muted)]">
                <th className="px-4 py-2 font-medium">Date</th>
                <th className="px-4 py-2 font-medium">Account</th>
                <th className="px-4 py-2 font-medium">Category</th>
                <th className="px-4 py-2 font-medium">Description</th>
                <th className="px-4 py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {recent.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-2 text-[var(--ink-secondary)] tabular-nums">
                    {formatDate(t.date)}
                  </td>
                  <td className="px-4 py-2 text-[var(--ink-primary)]">{t.account.nickname}</td>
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
