import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/format";

function dateOnlyString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function subtractDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() - days);
  return d;
}

export type DueReminder = {
  ruleId: string;
  message: string;
};

// A bill is due for a reminder today when today is exactly
// notifyDaysBefore days ahead of its nextDueDate, and it hasn't already
// been sent today (guards against a cron firing twice, or catching up
// several days at once and re-sending old ones).
export async function getDueReminders(now: Date = new Date()): Promise<DueReminder[]> {
  const today = dateOnlyString(now);

  const rules = await prisma.recurringRule.findMany({
    where: { isActive: true, notifyEnabled: true },
    include: { sourceAccount: true },
  });

  const due: DueReminder[] = [];
  for (const rule of rules) {
    const notifyDate = dateOnlyString(subtractDays(rule.nextDueDate, rule.notifyDaysBefore));
    if (notifyDate !== today) continue;
    if (rule.lastNotifiedDate === today) continue;

    const dueDateLabel = rule.notifyDaysBefore === 0 ? "today" : `on ${rule.nextDueDate.toDateString()}`;
    due.push({
      ruleId: rule.id,
      message:
        `🔔 ${rule.name} — ${formatMoney(rule.amount, true)} due ${dueDateLabel} ` +
        `(${rule.sourceAccount.nickname}). Once paid, confirm it in the app.`,
    });
  }
  return due;
}

export async function markReminderSent(ruleId: string, now: Date = new Date()): Promise<void> {
  await prisma.recurringRule.update({
    where: { id: ruleId },
    data: { lastNotifiedDate: dateOnlyString(now) },
  });
}
