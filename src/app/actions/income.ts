"use server";

import { z } from "zod";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const jimSalarySchema = z.object({
  amount: z.coerce.number().positive(),
  householdShare: z.coerce.number().nonnegative(),
  reserveShare: z.coerce.number().nonnegative(),
  date: z.string().min(1),
});

// Jim's payday genuinely moves around (10th-26th), so this is a one-tap
// action used the day it actually happens instead of a guessed recurring
// rule: records the salary landing in IndusInd, then sweeps the two
// shares out — same net effect as the old fixed-date automation, just
// triggered by a person instead of a wrong calendar guess.
export async function recordJimSalaryAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = jimSalarySchema.parse({
    amount: formData.get("amount"),
    householdShare: formData.get("householdShare"),
    reserveShare: formData.get("reserveShare"),
    date: formData.get("date"),
  });

  if (parsed.householdShare + parsed.reserveShare > parsed.amount + 0.01) {
    throw new Error("The two shares add up to more than the amount received.");
  }

  const [jimIndusind, nichuIcici, jimHdfc, salaryCategory, transferCategory] = await Promise.all([
    prisma.account.findFirstOrThrow({ where: { bankName: "IndusInd" } }),
    prisma.account.findFirstOrThrow({ where: { purpose: "HOUSEHOLD_OPS" } }),
    prisma.account.findFirstOrThrow({ where: { purpose: "RESERVE" } }),
    prisma.category.findFirst({ where: { name: "Salary – Jim" } }),
    prisma.category.findFirst({ where: { name: "Account Transfer" } }),
  ]);

  const date = new Date(parsed.date);

  await prisma.transaction.create({
    data: {
      accountId: jimIndusind.id,
      direction: "IN",
      amount: parsed.amount,
      categoryId: salaryCategory?.id,
      date,
      description: "Salary – Jim",
      createdById: session.user.id,
    },
  });

  if (parsed.householdShare > 0) {
    const groupId = crypto.randomUUID();
    await prisma.$transaction([
      prisma.transaction.create({
        data: {
          accountId: jimIndusind.id,
          direction: "OUT",
          amount: parsed.householdShare,
          categoryId: transferCategory?.id,
          date,
          description: "Jim → Household Ops sweep",
          transferGroupId: groupId,
          createdById: session.user.id,
        },
      }),
      prisma.transaction.create({
        data: {
          accountId: nichuIcici.id,
          direction: "IN",
          amount: parsed.householdShare,
          categoryId: transferCategory?.id,
          date,
          description: "Jim → Household Ops sweep",
          transferGroupId: groupId,
          createdById: session.user.id,
        },
      }),
    ]);
  }

  if (parsed.reserveShare > 0) {
    const groupId = crypto.randomUUID();
    await prisma.$transaction([
      prisma.transaction.create({
        data: {
          accountId: jimIndusind.id,
          direction: "OUT",
          amount: parsed.reserveShare,
          categoryId: transferCategory?.id,
          date,
          description: "Jim → Reserve sweep",
          transferGroupId: groupId,
          createdById: session.user.id,
        },
      }),
      prisma.transaction.create({
        data: {
          accountId: jimHdfc.id,
          direction: "IN",
          amount: parsed.reserveShare,
          categoryId: transferCategory?.id,
          date,
          description: "Jim → Reserve sweep",
          transferGroupId: groupId,
          createdById: session.user.id,
        },
      }),
    ]);
  }

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/reports");
  redirect("/");
}
