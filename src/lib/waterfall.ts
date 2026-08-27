import { prisma } from "@/lib/prisma";

// Fills an account's envelopes in priority order (sortOrder ascending):
// each envelope with a target gets topped up to that target before the
// next one gets anything; a target-less envelope absorbs everything
// remaining. Money that doesn't fit anywhere (every envelope already at
// its target, or none of them have room) is left as plain, unallocated
// account balance — never lost, just not earmarked to a specific pot.
//
// Used for Jim's Reserve share landing in one lump (Emergency Fund,
// then Emergency Buffer) — deliberately NOT used for accounts whose
// goals don't have real targets (Giving/Seed, Vacation, Wedding, …),
// which stay hand-allocated since there's no target to fill toward.
export async function distributeWaterfall(
  accountId: string,
  amount: number,
  transactionId: string,
  date: Date,
): Promise<void> {
  if (amount <= 0) return;
  const envelopes = await prisma.envelope.findMany({
    where: { accountId },
    orderBy: { sortOrder: "asc" },
  });

  let remaining = amount;
  for (const envelope of envelopes) {
    if (remaining <= 0) break;
    const room = envelope.targetAmount
      ? Math.max(0, envelope.targetAmount - envelope.currentAmount)
      : remaining;
    const take = Math.min(remaining, room);
    if (take <= 0) continue;

    await prisma.$transaction([
      prisma.envelopeEntry.create({
        data: {
          envelopeId: envelope.id,
          amount: take,
          reason: "CONTRIBUTION",
          note: "Auto-allocated on arrival",
          transactionId,
          date,
        },
      }),
      prisma.envelope.update({
        where: { id: envelope.id },
        data: { currentAmount: { increment: take } },
      }),
    ]);
    remaining -= take;
  }
}
