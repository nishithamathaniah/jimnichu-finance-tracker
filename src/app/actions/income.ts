"use server";

import { z } from "zod";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { distributeWaterfall } from "@/lib/waterfall";

const salarySchema = z.object({
  amount: z.coerce.number().positive(),
  householdShare: z.coerce.number().nonnegative(),
  secondShare: z.coerce.number().nonnegative(),
  date: z.string().min(1),
});

// Neither salary is ever auto-posted on a guessed date — both land via a
// real bank transfer only you can confirm actually happened, so both are
// one-tap "record it" actions used the day it's real, not a recurring
// rule assuming it. Bills stay auto-posted since those are fixed
// obligations you're reminded about, not something whose timing/amount
// varies by your own hand.

const jimAccounts = () =>
  Promise.all([
    prisma.account.findFirstOrThrow({ where: { bankName: "IndusInd" } }),
    prisma.account.findFirstOrThrow({ where: { purpose: "HOUSEHOLD_OPS" } }),
    prisma.account.findFirstOrThrow({ where: { purpose: "RESERVE" } }),
    prisma.category.findFirst({ where: { name: "Salary – Jim" } }),
    prisma.category.findFirst({ where: { name: "Account Transfer" } }),
  ]);

async function postSalaryAndSweeps(opts: {
  userId: string;
  landingAccountId: string;
  amount: number;
  date: Date;
  salaryCategoryId?: string;
  salaryLabel: string;
  transferCategoryId?: string;
  sweeps: { accountId: string; amount: number; label: string; waterfall?: boolean }[];
}) {
  await prisma.transaction.create({
    data: {
      accountId: opts.landingAccountId,
      direction: "IN",
      amount: opts.amount,
      categoryId: opts.salaryCategoryId,
      date: opts.date,
      description: opts.salaryLabel,
      createdById: opts.userId,
    },
  });

  for (const sweep of opts.sweeps) {
    if (sweep.amount <= 0) continue;
    const groupId = crypto.randomUUID();
    const [, inTxn] = await prisma.$transaction([
      prisma.transaction.create({
        data: {
          accountId: opts.landingAccountId,
          direction: "OUT",
          amount: sweep.amount,
          categoryId: opts.transferCategoryId,
          date: opts.date,
          description: sweep.label,
          transferGroupId: groupId,
          createdById: opts.userId,
        },
      }),
      prisma.transaction.create({
        data: {
          accountId: sweep.accountId,
          direction: "IN",
          amount: sweep.amount,
          categoryId: opts.transferCategoryId,
          date: opts.date,
          description: sweep.label,
          transferGroupId: groupId,
          createdById: opts.userId,
        },
      }),
    ]);
    if (sweep.waterfall) {
      await distributeWaterfall(sweep.accountId, sweep.amount, inTxn.id, opts.date);
    }
  }
}

export async function recordJimSalaryAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = salarySchema.parse({
    amount: formData.get("amount"),
    householdShare: formData.get("householdShare"),
    secondShare: formData.get("reserveShare"),
    date: formData.get("date"),
  });
  if (parsed.householdShare + parsed.secondShare > parsed.amount + 0.01) {
    throw new Error("The two shares add up to more than the amount received.");
  }

  const [jimIndusind, nichuIcici, jimHdfc, salaryCategory, transferCategory] = await jimAccounts();

  await postSalaryAndSweeps({
    userId: session.user.id,
    landingAccountId: jimIndusind.id,
    amount: parsed.amount,
    date: new Date(parsed.date),
    salaryCategoryId: salaryCategory?.id,
    salaryLabel: "Salary – Jim",
    transferCategoryId: transferCategory?.id,
    sweeps: [
      { accountId: nichuIcici.id, amount: parsed.householdShare, label: "Jim → Household Ops sweep" },
      // Reserve share auto-fills Emergency Fund, then Emergency Buffer —
      // the only two envelopes with real targets, so a waterfall makes
      // sense here (unlike the goals on the joint savings account).
      { accountId: jimHdfc.id, amount: parsed.secondShare, label: "Jim → Reserve sweep", waterfall: true },
    ],
  });

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/reports");
  redirect("/");
}

export async function recordNichuSalaryAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = salarySchema.parse({
    amount: formData.get("amount"),
    householdShare: formData.get("householdShare"),
    secondShare: formData.get("jointSavingsShare"),
    date: formData.get("date"),
  });
  if (parsed.householdShare + parsed.secondShare > parsed.amount + 0.01) {
    throw new Error("The two shares add up to more than the amount received.");
  }

  const [nichuHdfc, nichuIcici, nichuSbi, salaryCategory, transferCategory] = await Promise.all([
    prisma.account.findFirstOrThrow({ where: { bankName: "HDFC", purpose: "INCOME_LANDING" } }),
    prisma.account.findFirstOrThrow({ where: { purpose: "HOUSEHOLD_OPS" } }),
    prisma.account.findFirstOrThrow({ where: { purpose: "JOINT_GOALS" } }),
    prisma.category.findFirst({ where: { name: "Salary – Nichu" } }),
    prisma.category.findFirst({ where: { name: "Account Transfer" } }),
  ]);

  await postSalaryAndSweeps({
    userId: session.user.id,
    landingAccountId: nichuHdfc.id,
    amount: parsed.amount,
    date: new Date(parsed.date),
    salaryCategoryId: salaryCategory?.id,
    salaryLabel: "Salary – Nichu",
    transferCategoryId: transferCategory?.id,
    sweeps: [
      { accountId: nichuIcici.id, amount: parsed.householdShare, label: "Nichu → Household Ops sweep" },
      // No waterfall here — the joint savings goals (giving, purchases,
      // vacation, wedding, …) don't have fixed targets, so this lands as
      // plain unallocated balance for you to assign by hand.
      { accountId: nichuSbi.id, amount: parsed.secondShare, label: "Nichu → Joint Savings sweep" },
    ],
  });

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/reports");
  redirect("/");
}
