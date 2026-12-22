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
import { ACCOUNT_PURPOSES, type AccountPurpose } from "@/lib/constants";
import { SyncOnLoad } from "@/components/sync-on-load";
import { DueBills } from "@/components/due-bills";
import { BudgetMeter } from "@/components/budget-meter";

// A hero balance + a swipeable row of accounts + a plain list of what's
// left to spend, in that order — the shape of a consumer finance app's
// home screen (Revolut, Monzo, Cash App), not a dashboard of boxed stat
// tiles and a grid. Everything else (charts, goal progress, full
// transaction history) is still one tap away via the bottom nav's More
// menu or an account's own page.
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

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <main className="mx-auto max-w-lg px-4 pt-6">
      <SyncOnLoad />

      <p className="text-sm text-[var(--ink-secondary)]">{greeting}</p>
      <p className="font-display mt-1 text-5xl font-medium tracking-tight text-[var(--ink-primary)]">
        {formatMoney(netWorth)}
      </p>
      <p className="mt-1 text-xs uppercase tracking-wide text-[var(--ink-muted)]">Net worth · all banks</p>

      <div className="mt-4 flex gap-4 text-sm">
        <p className="text-[var(--ink-secondary)]">
          <span className="font-medium text-[var(--ink-primary)]">{formatMoney(summary.income)}</span> in
        </p>
        <p className="text-[var(--ink-secondary)]">
          <span className="font-medium text-[var(--ink-primary)]">{formatMoney(summary.expense)}</span> out
        </p>
        <span className="text-[var(--ink-muted)]">this month</span>
      </div>

      <div className="-mx-4 mt-6 flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {accounts.map((a) => {
          const available = unallocated[a.id];
          const balance = balances[a.id] ?? 0;
          return (
            <Link
              key={a.id}
              href={`/accounts/${a.id}`}
              className="card-shadow w-40 shrink-0 snap-start rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <p className="truncate text-xs font-medium text-[var(--ink-primary)]">{a.nickname}</p>
              <p className="text-[10px] text-[var(--ink-muted)]">
                {a.owner.name} · {a.bankName}
              </p>
              <p className="font-display mt-3 text-lg font-medium text-[var(--ink-primary)]">
                {formatMoney(typeof available === "number" ? available : balance)}
              </p>
              <p className="text-[10px] uppercase tracking-wide text-[var(--ink-muted)]">
                {typeof available === "number" ? "Available" : ACCOUNT_PURPOSES[a.purpose as AccountPurpose]}
              </p>
            </Link>
          );
        })}
      </div>

      {unrecorded.length > 0 && (
        <div className="mt-5 rounded-xl border border-[var(--status-warning)] bg-[var(--status-warning)]/10 px-4 py-3 text-sm text-[var(--ink-primary)]">
          {unrecorded.map((item, i) => (
            <span key={item.href}>
              {i > 0 && " · "}
              <Link href={item.href} className="font-medium text-[var(--accent)] underline">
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
              <span className="font-medium text-[var(--status-warning)]">{formatMoney(loan.outstanding)}</span>
            </p>
          ))}
          <Link href="/loans" className="text-xs text-[var(--accent)] underline">
            Manage loans →
          </Link>
        </div>
      )}

      <section className="mt-7 pb-8">
        <h2 className="font-display text-lg font-medium text-[var(--ink-primary)]">This month</h2>
        <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
          What&apos;s left to spend, by category — not the account balance.
        </p>
        <div className="mt-2">
          <BudgetMeter categories={budgets} />
        </div>
      </section>
    </main>
  );
}
