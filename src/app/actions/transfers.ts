"use server";

import { z } from "zod";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const transferSchema = z.object({
  sourceAccountId: z.string().min(1),
  destinationAccountId: z.string().min(1),
  amount: z.coerce.number().positive(),
  date: z.string().min(1),
  description: z.string().optional(),
  envelopeId: z.string().optional(),
});

export async function createTransferAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = transferSchema.parse({
    sourceAccountId: formData.get("sourceAccountId"),
    destinationAccountId: formData.get("destinationAccountId"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description") || undefined,
    envelopeId: formData.get("envelopeId") || undefined,
  });

  if (parsed.sourceAccountId === parsed.destinationAccountId) {
    throw new Error("Source and destination accounts must be different.");
  }

  const category = await prisma.category.findFirst({ where: { name: "Account Transfer" } });
  const transferGroupId = crypto.randomUUID();
  const date = new Date(parsed.date);

  const [, inTxn] = await prisma.$transaction([
    prisma.transaction.create({
      data: {
        accountId: parsed.sourceAccountId,
        direction: "OUT",
        categoryId: category?.id,
        amount: parsed.amount,
        date,
        description: parsed.description,
        transferGroupId,
        createdById: session.user.id,
      },
    }),
    prisma.transaction.create({
      data: {
        accountId: parsed.destinationAccountId,
        direction: "IN",
        categoryId: category?.id,
        envelopeId: parsed.envelopeId,
        amount: parsed.amount,
        date,
        description: parsed.description,
        transferGroupId,
        createdById: session.user.id,
      },
    }),
  ]);

  if (parsed.envelopeId) {
    await prisma.$transaction([
      prisma.envelopeEntry.create({
        data: {
          envelopeId: parsed.envelopeId,
          amount: parsed.amount,
          reason: "CONTRIBUTION",
          note: parsed.description,
          transactionId: inTxn.id,
          recordedById: session.user.id,
        },
      }),
      prisma.envelope.update({
        where: { id: parsed.envelopeId },
        data: { currentAmount: { increment: parsed.amount } },
      }),
    ]);
  }

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/envelopes");
  revalidatePath("/reports");
  redirect(`/accounts/${parsed.sourceAccountId}`);
}
