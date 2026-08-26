"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const transactionSchema = z.object({
  accountId: z.string().min(1),
  direction: z.enum(["IN", "OUT"]),
  categoryId: z.string().min(1),
  amount: z.coerce.number().positive(),
  date: z.string().min(1),
  description: z.string().optional(),
  isCustodial: z.coerce.boolean().optional(),
});

export async function createTransactionAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = transactionSchema.parse({
    accountId: formData.get("accountId"),
    direction: formData.get("direction"),
    categoryId: formData.get("categoryId"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description") || undefined,
    isCustodial: formData.get("isCustodial") === "on",
  });

  await prisma.transaction.create({
    data: {
      accountId: parsed.accountId,
      direction: parsed.direction,
      categoryId: parsed.categoryId,
      amount: parsed.amount,
      date: new Date(parsed.date),
      description: parsed.description,
      isCustodial: parsed.isCustodial ?? false,
      createdById: session.user.id,
    },
  });

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath(`/accounts/${parsed.accountId}`);
  revalidatePath("/reports");
  redirect(`/accounts/${parsed.accountId}`);
}

export async function deleteTransactionAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const id = formData.get("id");
  const accountId = formData.get("accountId");
  if (typeof id !== "string" || typeof accountId !== "string") return;

  const txn = await prisma.transaction.findUnique({ where: { id } });
  if (!txn) return;

  // Undo any envelope effect this transaction caused before deleting it.
  const entries = await prisma.envelopeEntry.findMany({ where: { transactionId: id } });
  await prisma.$transaction([
    ...entries.map((e) =>
      prisma.envelope.update({
        where: { id: e.envelopeId },
        data: { currentAmount: { decrement: e.amount } },
      }),
    ),
    prisma.envelopeEntry.deleteMany({ where: { transactionId: id } }),
    // A transfer leg shares its transferGroupId with its pair — remove both.
    txn.transferGroupId
      ? prisma.transaction.deleteMany({ where: { transferGroupId: txn.transferGroupId } })
      : prisma.transaction.delete({ where: { id } }),
  ]);

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath(`/accounts/${accountId}`);
  revalidatePath("/reports");
}
