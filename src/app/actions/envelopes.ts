"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const contributeSchema = z.object({
  envelopeId: z.string().min(1),
  amount: z.coerce.number(), // can be negative to withdraw/re-allocate
  note: z.string().optional(),
});

// A manual bump to an envelope's tracked amount — money that's already
// sitting in the account (e.g. this month's unallocated Reserve deposit)
// being earmarked to a goal, with no new real-money movement. Positive
// amount = contribution, negative = withdrawal back to "unallocated".
export async function adjustEnvelopeAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = contributeSchema.parse({
    envelopeId: formData.get("envelopeId"),
    amount: formData.get("amount"),
    note: formData.get("note") || undefined,
  });

  await prisma.$transaction([
    prisma.envelopeEntry.create({
      data: {
        envelopeId: parsed.envelopeId,
        amount: parsed.amount,
        reason: parsed.amount >= 0 ? "CONTRIBUTION" : "WITHDRAWAL",
        note: parsed.note,
        recordedById: session.user.id,
      },
    }),
    prisma.envelope.update({
      where: { id: parsed.envelopeId },
      data: { currentAmount: { increment: parsed.amount } },
    }),
  ]);

  revalidatePath("/");
  revalidatePath("/envelopes");
}

const targetSchema = z.object({
  envelopeId: z.string().min(1),
  targetAmount: z.coerce.number().nonnegative().optional(),
});

export async function setEnvelopeTargetAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const raw = formData.get("targetAmount");
  const parsed = targetSchema.parse({
    envelopeId: formData.get("envelopeId"),
    targetAmount: raw ? raw : undefined,
  });

  await prisma.envelope.update({
    where: { id: parsed.envelopeId },
    data: { targetAmount: parsed.targetAmount ?? null },
  });

  revalidatePath("/");
  revalidatePath("/envelopes");
}
