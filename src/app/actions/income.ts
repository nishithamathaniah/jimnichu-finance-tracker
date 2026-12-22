"use server";

import { z } from "zod";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { distributeWaterfall } from "@/lib/waterfall";

// Neither salary is ever auto-posted on a guessed date — both land via a
// real bank transfer only you can confirm actually happened, so both are
// one-tap "record it" actions used the day it's real, not a recurring
// rule assuming it. Bills work the same way (see confirmRuleDue in
// src/lib/recurring.ts) — nothing in this app posts a transaction on
// its own.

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

const jimSalarySchema = z.object({
  amount: z.coerce.number().positive(),
  householdShare: z.coerce.number().nonnegative(),
  reserveShare: z.coerce.number().nonnegative(),
  date: z.string().min(1),
});

// Jim's salary lands in IndusInd, then splits: most of it sweeps to
// Nichu's Spending (ICICI) as that month's household money, the rest
// stays as savings in Jim's HDFC (auto-filling Emergency Fund, then
// Emergency Buffer — the only two goals with a real target).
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
    prisma.account.findFirstOrThrow({ where: { purpose: "SPENDING" } }),
    prisma.account.findFirstOrThrow({ where: { purpose: "RESERVE" } }),
    prisma.category.findFirst({ where: { name: "Salary – Jim" } }),
    prisma.category.findFirst({ where: { name: "Account Transfer" } }),
  ]);

  await postSalaryAndSweeps({
    userId: session.user.id,
    landingAccountId: jimIndusind.id,
    amount: parsed.amount,
    date: new Date(parsed.date),
    salaryCategoryId: salaryCategory?.id,
    salaryLabel: "Salary – Jim",
    transferCategoryId: transferCategory?.id,
    sweeps: [
      { accountId: nichuIcici.id, amount: parsed.householdShare, label: "Jim → Spending sweep" },
      { accountId: jimHdfc.id, amount: parsed.reserveShare, label: "Jim → Savings sweep", waterfall: true },
    ],
  });

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/reports");
  redirect("/");
}

const nichuSalarySchema = z.object({
  amount: z.coerce.number().positive(),
  date: z.string().min(1),
});

// Nichu's salary lands straight in Spending (ICICI) — no split needed,
// it's already the one account every monthly budget and bill is paid
// from.
export async function recordNichuSalaryAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = nichuSalarySchema.parse({
    amount: formData.get("amount"),
    date: formData.get("date"),
  });

  const [nichuIcici, salaryCategory] = await Promise.all([
    prisma.account.findFirstOrThrow({ where: { purpose: "SPENDING" } }),
    prisma.category.findFirst({ where: { name: "Salary – Nichu" } }),
  ]);

  await prisma.transaction.create({
    data: {
      accountId: nichuIcici.id,
      direction: "IN",
      amount: parsed.amount,
      categoryId: salaryCategory?.id,
      date: new Date(parsed.date),
      description: "Salary – Nichu",
      createdById: session.user.id,
    },
  });

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/reports");
  redirect("/");
}

const otherIncomeSchema = z.object({
  amount: z.coerce.number().positive(),
  date: z.string().min(1),
  note: z.string().optional(),
});

// Irregular income (Nichu's work at her dad's school, cash or bank
// gifts) — unpredictable in both timing and amount, so there's no
// recurring rule for it. Lands straight in Spending (ICICI) like a
// salary, just recorded whenever it actually happens.
export async function recordOtherIncomeAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = otherIncomeSchema.parse({
    amount: formData.get("amount"),
    date: formData.get("date"),
    note: formData.get("note") || undefined,
  });

  const [nichuIcici, category] = await Promise.all([
    prisma.account.findFirstOrThrow({ where: { purpose: "SPENDING" } }),
    prisma.category.findFirst({ where: { name: "Other Income" } }),
  ]);

  await prisma.transaction.create({
    data: {
      accountId: nichuIcici.id,
      direction: "IN",
      amount: parsed.amount,
      categoryId: category?.id,
      date: new Date(parsed.date),
      description: parsed.note ?? "Other income",
      createdById: session.user.id,
    },
  });

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/reports");
  redirect("/");
}
