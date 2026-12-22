import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/format";
import { RECURRING_DIRECTIONS, type RecurringDirection } from "@/lib/constants";
import { frequencyLabel, type FrequencyUnit } from "@/lib/period";
import { getDueRules } from "@/lib/recurring";
import {
  toggleRecurringRuleAction,
  toggleRecurringNotifyAction,
  updateRecurringDueDateAction,
} from "@/app/actions/recurring";
import { NewRecurringRuleForm } from "./new-rule-form";
import { DueBills } from "@/components/due-bills";

export default async function RecurringPage() {
  const [rules, accounts, categories, envelopes, dueRules] = await Promise.all([
    prisma.recurringRule.findMany({
      include: { sourceAccount: true, destinationAccount: true, category: true, envelope: true },
      orderBy: [{ isActive: "desc" }, { nextDueDate: "asc" }],
    }),
    prisma.account.findMany({ include: { owner: true }, orderBy: [{ ownerId: "asc" }, { sortOrder: "asc" }] }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.envelope.findMany({ include: { account: true }, orderBy: { sortOrder: "asc" } }),
    getDueRules(),
  ]);

  const dueBills = dueRules.map((r) => ({
    id: r.id,
    name: r.name,
    amount: r.amount,
    nextDueDate: r.nextDueDate,
    sourceAccountNickname: r.sourceAccount.nickname,
  }));

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-lg font-semibold text-[var(--ink-primary)]">Recurring bills &amp; transfers</h1>
      <p className="mt-1 text-sm text-[var(--ink-secondary)]">
        Nothing here posts itself — a bank transfer only counts once you confirm it actually
        happened (below, or on the dashboard). Electricity, Maintenance, and Wifi quietly accrue
        their reserve in the background (see the Bills Reserve account) since they&apos;re not due
        every month; the rest post straight as a budgeted expense when confirmed. A WhatsApp
        reminder can text you the amount before any of them is due — set that up per bill in the
        &quot;Reminder&quot; column.
      </p>

      {dueBills.length > 0 && (
        <div className="mt-4">
          <DueBills bills={dueBills} />
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-left text-xs uppercase tracking-wide text-[var(--ink-muted)]">
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Type</th>
              <th className="px-4 py-2 font-medium">Amount</th>
              <th className="px-4 py-2 font-medium">Every</th>
              <th className="px-4 py-2 font-medium">Next due</th>
              <th className="px-4 py-2 font-medium">Account(s)</th>
              <th className="px-4 py-2 font-medium">Reminder</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {rules.map((r) => (
              <tr key={r.id} className={r.isActive ? "" : "opacity-50"}>
                <td className="px-4 py-2 text-[var(--ink-primary)]">{r.name}</td>
                <td className="px-4 py-2 text-[var(--ink-secondary)]">
                  {RECURRING_DIRECTIONS[r.direction as RecurringDirection] ?? r.direction}
                </td>
                <td className="px-4 py-2 tabular-nums text-[var(--ink-secondary)]">
                  {formatMoney(r.amount, true)}
                </td>
                <td className="px-4 py-2 text-[var(--ink-secondary)]">
                  {frequencyLabel(r.frequencyUnit as FrequencyUnit, r.frequencyCount)}
                </td>
                <td className="px-4 py-2">
                  <form action={updateRecurringDueDateAction} className="flex items-center gap-1">
                    <input type="hidden" name="id" value={r.id} />
                    <input
                      type="date"
                      name="nextDueDate"
                      defaultValue={r.nextDueDate.toISOString().slice(0, 10)}
                      className="rounded border border-[var(--border)] bg-transparent px-1.5 py-0.5 text-xs text-[var(--ink-primary)]"
                    />
                    <button type="submit" className="text-xs text-[var(--ink-primary)] underline">
                      Save
                    </button>
                  </form>
                </td>
                <td className="px-4 py-2 text-xs text-[var(--ink-secondary)]">
                  {r.sourceAccount.nickname}
                  {r.destinationAccount ? ` → ${r.destinationAccount.nickname}` : ""}
                </td>
                <td className="px-4 py-2">
                  <form action={toggleRecurringNotifyAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="notifyEnabled" value={String(r.notifyEnabled)} />
                    <button
                      type="submit"
                      className={`text-xs underline ${
                        r.notifyEnabled ? "text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"
                      }`}
                    >
                      {r.notifyEnabled
                        ? `WhatsApp${r.notifyDaysBefore > 0 ? ` (${r.notifyDaysBefore}d before)` : ""}`
                        : "Off"}
                    </button>
                  </form>
                </td>
                <td className="px-4 py-2 text-right">
                  <form action={toggleRecurringRuleAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="isActive" value={String(r.isActive)} />
                    <button type="submit" className="text-xs text-[var(--ink-muted)] underline">
                      {r.isActive ? "Pause" : "Resume"}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="mt-8 pb-12">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Add a recurring rule</h2>
        <NewRecurringRuleForm accounts={accounts} categories={categories} envelopes={envelopes} />
      </section>
    </main>
  );
}
