import Link from "next/link";
import {
  getDashboardData,
  getMonthSummary,
  hasRecordedJimSalaryThisMonth,
  hasRecordedNichuSalaryThisMonth,
  getOpenLoans,
} from "@/lib/queries";
import { getMonthlyBudgetStatus } from "@/lib/budgets";
import { getDueRules } from "@/lib/recurring";
import { formatMoney } from "@/lib/format";
import { StatTile } from "@/components/stat-tile";
import { AccountCard } from "@/components/account-card";
import { SyncOnLoad } from "@/components/sync-on-load";
import { DueBills } from "@/components/due-bills";
import { BudgetMeter } from "@/components/budget-meter";

// Deliberately minimal: net worth, each account's status, what's left to
// spend this month, and anything that needs your attention right now.
// Spend charts, the recurring-bill list, goal progress, and transaction
// history all still exist — one click away on Reports / Recurring /
// Goals / each account's own page — rather than competing for space on
// the page you open every day.
export default async function DashboardPage() {
  const [{ accounts, balances, unallocated, netWorth }, summary, jimDone, nichuDone, openLoans, dueRules, budgets] =
    await Promise.all([
      getDashboardData(),
      getMonthSummary(0),
      hasRecordedJimSalaryThisMonth(),
      hasRecordedNichuSalaryThisMonth(),
      getOpenLoans(),
      getDueRules(),
      getMonthlyBudgetStatus(),
    ]);

  const dueBills = dueRules.map((r) => ({
    id: r.id,
    name: r.name,
    amount: r.amount,
    nextDueDate: r.nextDueDate,
    sourceAccountNickname: r.sourceAccount.nickname,
  }));

  const unrecorded = [
    !nichuDone && { label: "your salary", href: "/income/nichu-salary" },
    !jimDone && { label: "Jim's salary", href: "/income/jim-salary" },
  ].filter((x): x is { label: string; href: string } => Boolean(x));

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
            href="/income/other"
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--ink-primary)] hover:bg-[var(--border)]"
          >
            + Other income
          </Link>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile label="Net worth (all banks)" value={formatMoney(netWorth)} />
        <StatTile label="Income this month" value={formatMoney(summary.income)} />
        <StatTile label="Spent this month" value={formatMoney(summary.expense)} />
      </div>

      <section className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">This month&apos;s budgets</h2>
        <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
          What&apos;s left to spend, by category — not the account balance.
        </p>
        <div className="mt-2">
          <BudgetMeter categories={budgets} />
        </div>
      </section>

      {unrecorded.length > 0 && (
        <div className="mt-4 rounded-xl border border-[var(--series-4)] bg-[var(--series-4)]/10 px-4 py-3 text-sm text-[var(--ink-primary)]">
          {unrecorded.map((item, i) => (
            <span key={item.href}>
              {i > 0 && " · "}
              <Link href={item.href} className="font-medium text-[var(--series-1)] underline">
                Record {item.label}
              </Link>
            </span>
          ))}{" "}
          whenever it lands — no need to guess the date in advance.
        </div>
      )}

      {dueBills.length > 0 && (
        <div className="mt-4">
          <DueBills bills={dueBills} />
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

      <section className="mt-8 pb-12">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Accounts</h2>
        <p className="mt-1 text-xs text-[var(--ink-secondary)]">
          &quot;Available to spend&quot; already excludes money earmarked for bill reserves and
          goals in that account — it&apos;s the safe-to-spend number, not the raw balance. Tap
          an account for the full breakdown and its transactions.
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
    </main>
  );
}
