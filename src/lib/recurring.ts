import { prisma } from "@/lib/prisma";
import { addPeriod, periodKey, periodStart, type FrequencyUnit } from "@/lib/period";

export type PostedItem = {
  ruleName: string;
  kind: "accrual" | "posted";
  amount: number;
  description: string;
};

// Walk every period (week or month) from just after a rule's last
// accrual up to the current one, posting the accrual amount into its
// envelope each time. For a bill paid every 2-4 months this is what
// turns it into a steady monthly reserve instead of a once-in-a-while
// spike; for a weekly or monthly bill (food subscription, rent, giving)
// it's what makes that money visibly "earmarked, not yet paid" for the
// gap between salary landing and the bill's actual due date, instead of
// being indistinguishable from money that's free to spend.
async function runAccruals(now: Date): Promise<PostedItem[]> {
  const posted: PostedItem[] = [];
  const rules = await prisma.recurringRule.findMany({
    where: { isActive: true, envelopeId: { not: null } },
    include: { envelope: true },
  });

  for (const rule of rules) {
    if (!rule.envelopeId) continue;
    const unit = rule.frequencyUnit as FrequencyUnit;
    const currentPeriod = periodKey(now, unit);
    let cursor = rule.lastAccrualPeriod
      ? addPeriod(periodStart(rule.lastAccrualPeriod, unit), unit, 1)
      : new Date(rule.createdAt);
    let guard = 0;
    while (periodKey(cursor, unit) <= currentPeriod && guard < 60) {
      const thisPeriod = periodKey(cursor, unit);
      await prisma.$transaction([
        prisma.envelopeEntry.create({
          data: {
            envelopeId: rule.envelopeId,
            amount: rule.accrualAmount,
            reason: "ACCRUAL",
            note: `${rule.name} — set-aside`,
            date: cursor,
          },
        }),
        prisma.envelope.update({
          where: { id: rule.envelopeId },
          data: { currentAmount: { increment: rule.accrualAmount } },
        }),
        prisma.recurringRule.update({
          where: { id: rule.id },
          data: { lastAccrualPeriod: thisPeriod },
        }),
      ]);
      posted.push({
        ruleName: rule.name,
        kind: "accrual",
        amount: rule.accrualAmount,
        description: `Set aside ${rule.accrualAmount} for ${rule.name} (${thisPeriod})`,
      });
      cursor = addPeriod(cursor, unit, 1);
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
    const unit = rule.frequencyUnit as FrequencyUnit;
    let guard = 0;
    let dueDate = rule.nextDueDate;
    while (dueDate <= now && guard < 52) {
      if (rule.direction === "TRANSFER") {
        if (!rule.destinationAccountId) {
          break;
        }
        const transferGroupId = `xfer_${rule.id}_${periodKey(dueDate, unit)}`;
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
          // this period, paying it always empties it back out.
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

      dueDate = addPeriod(dueDate, unit, rule.frequencyCount);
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
