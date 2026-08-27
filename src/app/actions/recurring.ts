"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { confirmRuleDue } from "@/lib/recurring";

const ruleSchema = z.object({
  name: z.string().min(1),
  direction: z.enum(["IN", "OUT", "TRANSFER"]),
  amount: z.coerce.number().positive(),
  frequencyUnit: z.enum(["WEEK", "MONTH"]),
  frequencyCount: z.coerce.number().int().min(1).max(12),
  nextDueDate: z.string().min(1),
  sourceAccountId: z.string().min(1),
  destinationAccountId: z.string().optional(),
  categoryId: z.string().optional(),
  envelopeId: z.string().optional(),
  isCustodial: z.coerce.boolean().optional(),
  notifyEnabled: z.coerce.boolean().optional(),
  notifyDaysBefore: z.coerce.number().int().min(0).max(14).optional(),
});

export async function createRecurringRuleAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = ruleSchema.parse({
    name: formData.get("name"),
    direction: formData.get("direction"),
    amount: formData.get("amount"),
    frequencyUnit: formData.get("frequencyUnit"),
    frequencyCount: formData.get("frequencyCount"),
    nextDueDate: formData.get("nextDueDate"),
    sourceAccountId: formData.get("sourceAccountId"),
    destinationAccountId: formData.get("destinationAccountId") || undefined,
    categoryId: formData.get("categoryId") || undefined,
    envelopeId: formData.get("envelopeId") || undefined,
    isCustodial: formData.get("isCustodial") === "on",
    notifyEnabled: formData.get("notifyEnabled") === "on",
    notifyDaysBefore: formData.get("notifyDaysBefore") || 0,
  });

  if (parsed.direction === "TRANSFER" && !parsed.destinationAccountId) {
    throw new Error("Transfers need a destination account.");
  }

  await prisma.recurringRule.create({
    data: {
      name: parsed.name,
      direction: parsed.direction,
      amount: parsed.amount,
      accrualAmount: parsed.amount / parsed.frequencyCount,
      frequencyUnit: parsed.frequencyUnit,
      frequencyCount: parsed.frequencyCount,
      nextDueDate: new Date(parsed.nextDueDate),
      sourceAccountId: parsed.sourceAccountId,
      destinationAccountId: parsed.destinationAccountId,
      categoryId: parsed.categoryId,
      envelopeId: parsed.envelopeId,
      isCustodial: parsed.isCustodial ?? false,
      notifyEnabled: parsed.notifyEnabled ?? false,
      notifyDaysBefore: parsed.notifyDaysBefore ?? 0,
    },
  });

  revalidatePath("/recurring");
  revalidatePath("/");
}

export async function toggleRecurringNotifyAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const id = formData.get("id");
  const notifyEnabled = formData.get("notifyEnabled") === "true";
  if (typeof id !== "string") return;

  await prisma.recurringRule.update({ where: { id }, data: { notifyEnabled: !notifyEnabled } });
  revalidatePath("/recurring");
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

const confirmSchema = z.object({
  id: z.string().min(1),
  amount: z.coerce.number().positive(),
  date: z.string().min(1),
});

// Only ever called by a person, after the real bank transfer already
// happened — nothing in this app posts a bill payment on its own.
export async function confirmRecurringDueAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = confirmSchema.parse({
    id: formData.get("id"),
    amount: formData.get("amount"),
    date: formData.get("date"),
  });

  await confirmRuleDue(parsed.id, parsed.amount, new Date(parsed.date));

  revalidatePath("/");
  revalidatePath("/recurring");
  revalidatePath("/accounts");
  revalidatePath("/reports");
}
