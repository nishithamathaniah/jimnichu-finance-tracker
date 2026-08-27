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
// envelope each time. This is bookkeeping only — it reshuffles how much
// of the money ALREADY in the account is considered earmarked, it never
// claims a bank transfer happened. That's why it's safe to run
// automatically, unlike actually posting a bill as paid (see
// confirmRuleDue below).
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

// The only thing that runs on its own on every dashboard load: reserve
// bookkeeping, never a transaction. Actually posting a bill as paid
// requires a person to confirm it — see confirmRuleDue.
export async function processDueRecurringRules(): Promise<PostedItem[]> {
  return runAccruals(new Date());
}

// Bills due for confirmation (nextDueDate has arrived) — shown on the
// dashboard and the Recurring page with a "mark as paid" action, never
// posted on their own.
export async function getDueRules(now: Date = new Date()) {
  return prisma.recurringRule.findMany({
    where: { isActive: true, nextDueDate: { lte: now } },
    include: { sourceAccount: true, destinationAccount: true },
    orderBy: { nextDueDate: "asc" },
  });
}

// Posts exactly one occurrence of a rule as paid/received — called only
// when a person confirms the real bank transfer already happened, with
// the actual amount and date (defaults to the rule's amount and today,
// editable in case either differed). Advances nextDueDate by one period
// from where it was, not from the confirmation date, so the schedule
// stays anchored to the bill's real cadence even if you confirm late.
export async function confirmRuleDue(ruleId: string, amount: number, date: Date): Promise<PostedItem> {
  const rule = await prisma.recurringRule.findUniqueOrThrow({ where: { id: ruleId } });
  const unit = rule.frequencyUnit as FrequencyUnit;

  if (rule.direction === "TRANSFER") {
    if (!rule.destinationAccountId) throw new Error("This rule has no destination account.");
    const transferGroupId = `xfer_${rule.id}_${periodKey(date, unit)}_${date.getTime()}`;
    const [, inTxn] = await prisma.$transaction([
      prisma.transaction.create({
        data: {
          date,
          amount,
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
          date,
          amount,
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
            amount,
            reason: "CONTRIBUTION",
            note: rule.name,
            transactionId: inTxn.id,
            date,
          },
        }),
        prisma.envelope.update({
          where: { id: rule.envelopeId },
          data: { currentAmount: { increment: amount } },
        }),
      ]);
    }
  } else {
    const txn = await prisma.transaction.create({
      data: {
        date,
        amount,
        direction: rule.direction,
        accountId: rule.sourceAccountId,
        categoryId: rule.categoryId,
        recurringRuleId: rule.id,
        description: rule.name,
        isCustodial: rule.isCustodial,
      },
    });

    if (rule.envelopeId && rule.direction === "OUT") {
      // Drain the reserve that's been earmarked for this bill — whether
      // it built up over several periods or was only accrued this one,
      // paying it always empties it back out.
      await prisma.$transaction([
        prisma.envelopeEntry.create({
          data: {
            envelopeId: rule.envelopeId,
            amount: -amount,
            reason: "SPEND",
            note: rule.name,
            transactionId: txn.id,
            date,
          },
        }),
        prisma.envelope.update({
          where: { id: rule.envelopeId },
          data: { currentAmount: { decrement: amount } },
        }),
      ]);
    } else if (rule.envelopeId) {
      await prisma.$transaction([
        prisma.envelopeEntry.create({
          data: {
            envelopeId: rule.envelopeId,
            amount,
            reason: "CONTRIBUTION",
            note: rule.name,
            transactionId: txn.id,
            date,
          },
        }),
        prisma.envelope.update({
          where: { id: rule.envelopeId },
          data: { currentAmount: { increment: amount } },
        }),
      ]);
    }
  }

  await prisma.recurringRule.update({
    where: { id: rule.id },
    data: { nextDueDate: addPeriod(rule.nextDueDate, unit, rule.frequencyCount) },
  });

  return {
    ruleName: rule.name,
    kind: "posted",
    amount,
    description: `${rule.name}: ${rule.direction === "OUT" ? "-" : "+"}${amount}`,
  };
}
