import { prisma } from "@/lib/prisma";
import { monthKey } from "@/lib/format";

export type PostedItem = {
  ruleName: string;
  kind: "accrual" | "posted";
  amount: number;
  description: string;
};

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

// Walk every calendar month from just after a rule's last accrual up to
// the current month, posting the accrual amount into its envelope each
// time. For a bill paid every 2-4 months this is what turns it into a
// steady monthly reserve instead of a once-in-a-while spike; for a
// monthly bill (rent, giving) it's what makes that money visibly
// "earmarked, not yet paid" for the days between salary landing and the
// bill's actual due date, instead of being indistinguishable from money
// that's free to spend.
async function runAccruals(now: Date): Promise<PostedItem[]> {
  const posted: PostedItem[] = [];
  const rules = await prisma.recurringRule.findMany({
    where: { isActive: true, envelopeId: { not: null } },
    include: { envelope: true },
  });

  const currentMonth = monthKey(now);

  for (const rule of rules) {
    if (!rule.envelopeId) continue;
    let cursor = rule.lastAccrualMonth
      ? addMonths(new Date(`${rule.lastAccrualMonth}-01T00:00:00`), 1)
      : new Date(rule.createdAt);
    let guard = 0;
    while (monthKey(cursor) <= currentMonth && guard < 36) {
      const thisMonth = monthKey(cursor);
      await prisma.$transaction([
        prisma.envelopeEntry.create({
          data: {
            envelopeId: rule.envelopeId,
            amount: rule.accrualAmount,
            reason: "ACCRUAL",
            note: `${rule.name} — monthly set-aside`,
            date: cursor,
          },
        }),
        prisma.envelope.update({
          where: { id: rule.envelopeId },
          data: { currentAmount: { increment: rule.accrualAmount } },
        }),
        prisma.recurringRule.update({
          where: { id: rule.id },
          data: { lastAccrualMonth: thisMonth },
        }),
      ]);
      posted.push({
        ruleName: rule.name,
        kind: "accrual",
        amount: rule.accrualAmount,
        description: `Set aside ${rule.accrualAmount} for ${rule.name} (${thisMonth})`,
      });
      cursor = addMonths(cursor, 1);
      guard += 1;
    }
  }
  return posted;
}

// Post the real transaction(s) for every rule whose due date has arrived
// (looping in case the app wasn't opened for a while and several periods
// elapsed), then advance nextDueDate.
async function runDuePostings(now: Date): Promise<PostedItem[]> {
  const posted: PostedItem[] = [];
  const rules = await prisma.recurringRule.findMany({
    where: { isActive: true, nextDueDate: { lte: now } },
  });

  for (const rule of rules) {
    let guard = 0;
    let dueDate = rule.nextDueDate;
    while (dueDate <= now && guard < 24) {
      if (rule.direction === "TRANSFER") {
        if (!rule.destinationAccountId) {
          break;
        }
        const transferGroupId = `xfer_${rule.id}_${monthKey(dueDate)}`;
        const [outTxn, inTxn] = await prisma.$transaction([
          prisma.transaction.create({
            data: {
              date: dueDate,
              amount: rule.amount,
              direction: "OUT",
              accountId: rule.sourceAccountId,
              categoryId: rule.categoryId,
              recurringRuleId: rule.id,
              transferGroupId,
              description: rule.name,
              isCustodial: rule.isCustodial,
            },
          }),
          prisma.transaction.create({
            data: {
              date: dueDate,
              amount: rule.amount,
              direction: "IN",
              accountId: rule.destinationAccountId,
              categoryId: rule.categoryId,
              envelopeId: rule.envelopeId,
              recurringRuleId: rule.id,
              transferGroupId,
              description: rule.name,
              isCustodial: rule.isCustodial,
            },
          }),
        ]);
        if (rule.envelopeId) {
          await prisma.$transaction([
            prisma.envelopeEntry.create({
              data: {
                envelopeId: rule.envelopeId,
                amount: rule.amount,
                reason: "CONTRIBUTION",
                note: rule.name,
                transactionId: inTxn.id,
                date: dueDate,
              },
            }),
            prisma.envelope.update({
              where: { id: rule.envelopeId },
              data: { currentAmount: { increment: rule.amount } },
            }),
          ]);
        }
        void outTxn;
      } else {
        const txn = await prisma.transaction.create({
          data: {
            date: dueDate,
            amount: rule.amount,
            direction: rule.direction,
            accountId: rule.sourceAccountId,
            categoryId: rule.categoryId,
            recurringRuleId: rule.id,
            description: rule.name,
            isCustodial: rule.isCustodial,
          },
        });

        if (rule.envelopeId && rule.direction === "OUT") {
          // Drain the reserve that's been earmarked for this bill —
          // whether it built up over several months or was only accrued
          // this month, paying it always empties it back out.
          await prisma.$transaction([
            prisma.envelopeEntry.create({
              data: {
                envelopeId: rule.envelopeId,
                amount: -rule.amount,
                reason: "SPEND",
                note: rule.name,
                transactionId: txn.id,
                date: dueDate,
              },
            }),
            prisma.envelope.update({
              where: { id: rule.envelopeId },
              data: { currentAmount: { decrement: rule.amount } },
            }),
          ]);
        } else if (rule.envelopeId) {
          // IN/other direction rule feeding an envelope directly (not
          // currently used by the seed data, kept for a future recurring
          // contribution straight into a goal).
          await prisma.$transaction([
            prisma.envelopeEntry.create({
              data: {
                envelopeId: rule.envelopeId,
                amount: rule.amount,
                reason: "CONTRIBUTION",
                note: rule.name,
                transactionId: txn.id,
                date: dueDate,
              },
            }),
            prisma.envelope.update({
              where: { id: rule.envelopeId },
              data: { currentAmount: { increment: rule.amount } },
            }),
          ]);
        }
      }

      posted.push({
        ruleName: rule.name,
        kind: "posted",
        amount: rule.amount,
        description: `${rule.name}: ${rule.direction === "OUT" ? "-" : "+"}${rule.amount}`,
      });

      dueDate = addMonths(dueDate, rule.frequencyMonths);
      guard += 1;
    }

    await prisma.recurringRule.update({
      where: { id: rule.id },
      data: { nextDueDate: dueDate },
    });
  }

  return posted;
}

// The single entry point called on every dashboard load: catches up on
// anything due since the last visit with no manual data entry required.
export async function processDueRecurringRules(): Promise<PostedItem[]> {
  const now = new Date();
  const accrued = await runAccruals(now);
  const posted = await runDuePostings(now);
  return [...accrued, ...posted];
}
