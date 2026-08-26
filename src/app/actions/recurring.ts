"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const ruleSchema = z.object({
  name: z.string().min(1),
  direction: z.enum(["IN", "OUT", "TRANSFER"]),
  amount: z.coerce.number().positive(),
  frequencyMonths: z.coerce.number().int().min(1).max(12),
  nextDueDate: z.string().min(1),
  sourceAccountId: z.string().min(1),
  destinationAccountId: z.string().optional(),
  categoryId: z.string().optional(),
  envelopeId: z.string().optional(),
  isCustodial: z.coerce.boolean().optional(),
});

export async function createRecurringRuleAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = ruleSchema.parse({
    name: formData.get("name"),
    direction: formData.get("direction"),
    amount: formData.get("amount"),
    frequencyMonths: formData.get("frequencyMonths"),
    nextDueDate: formData.get("nextDueDate"),
    sourceAccountId: formData.get("sourceAccountId"),
    destinationAccountId: formData.get("destinationAccountId") || undefined,
    categoryId: formData.get("categoryId") || undefined,
    envelopeId: formData.get("envelopeId") || undefined,
    isCustodial: formData.get("isCustodial") === "on",
  });

  if (parsed.direction === "TRANSFER" && !parsed.destinationAccountId) {
    throw new Error("Transfers need a destination account.");
  }

  await prisma.recurringRule.create({
    data: {
      name: parsed.name,
      direction: parsed.direction,
      amount: parsed.amount,
      accrualAmount: parsed.amount / parsed.frequencyMonths,
      frequencyMonths: parsed.frequencyMonths,
      nextDueDate: new Date(parsed.nextDueDate),
      sourceAccountId: parsed.sourceAccountId,
      destinationAccountId: parsed.destinationAccountId,
      categoryId: parsed.categoryId,
      envelopeId: parsed.envelopeId,
      isCustodial: parsed.isCustodial ?? false,
    },
  });

  revalidatePath("/recurring");
  revalidatePath("/");
}

export async function toggleRecurringRuleAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const id = formData.get("id");
  const isActive = formData.get("isActive") === "true";
  if (typeof id !== "string") return;

  await prisma.recurringRule.update({ where: { id }, data: { isActive: !isActive } });
  revalidatePath("/recurring");
  revalidatePath("/");
}

const dueDateSchema = z.object({
  id: z.string().min(1),
  nextDueDate: z.string().min(1),
});

export async function updateRecurringDueDateAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = dueDateSchema.parse({
    id: formData.get("id"),
    nextDueDate: formData.get("nextDueDate"),
  });

  await prisma.recurringRule.update({
    where: { id: parsed.id },
    data: { nextDueDate: new Date(parsed.nextDueDate) },
  });

  revalidatePath("/recurring");
  revalidatePath("/");
}
