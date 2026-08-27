"use server";

import { z } from "zod";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const borrowSchema = z.object({
  lenderAccountId: z.string().min(1),
  borrowerAccountId: z.string().min(1),
  amount: z.coerce.number().positive(),
  note: z.string().optional(),
  date: z.string().min(1),
});

// "We used some savings to cover a shortfall" — moves the real money
// (a transfer) and remembers it's owed, under one running tab per
// lender/borrower account pair, so it can't quietly get forgotten.
export async function recordLoanAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = borrowSchema.parse({
    lenderAccountId: formData.get("lenderAccountId"),
    borrowerAccountId: formData.get("borrowerAccountId"),
    amount: formData.get("amount"),
    note: formData.get("note") || undefined,
    date: formData.get("date"),
  });

  if (parsed.lenderAccountId === parsed.borrowerAccountId) {
    throw new Error("Lender and borrower accounts must be different.");
  }

  const date = new Date(parsed.date);
  const category = await prisma.category.findFirst({ where: { name: "Account Transfer" } });
  const transferGroupId = crypto.randomUUID();

  const [, inTxn] = await prisma.$transaction([
    prisma.transaction.create({
      data: {
        accountId: parsed.lenderAccountId,
        direction: "OUT",
        amount: parsed.amount,
        categoryId: category?.id,
        date,
        description: parsed.note || "Loan between accounts",
        transferGroupId,
        createdById: session.user.id,
      },
    }),
    prisma.transaction.create({
      data: {
        accountId: parsed.borrowerAccountId,
        direction: "IN",
        amount: parsed.amount,
        categoryId: category?.id,
        date,
        description: parsed.note || "Loan between accounts",
        transferGroupId,
        createdById: session.user.id,
      },
    }),
  ]);

  const loan = await prisma.loan.upsert({
    where: {
      lenderAccountId_borrowerAccountId: {
        lenderAccountId: parsed.lenderAccountId,
        borrowerAccountId: parsed.borrowerAccountId,
      },
    },
    update: { outstanding: { increment: parsed.amount } },
    create: {
      lenderAccountId: parsed.lenderAccountId,
      borrowerAccountId: parsed.borrowerAccountId,
      outstanding: parsed.amount,
      note: parsed.note,
    },
  });

  await prisma.loanEntry.create({
    data: {
      loanId: loan.id,
      amount: parsed.amount,
      note: parsed.note,
      transactionId: inTxn.id,
      date,
    },
  });

  revalidatePath("/");
  revalidatePath("/loans");
  revalidatePath("/accounts");
}

const repaySchema = z.object({
  loanId: z.string().min(1),
  amount: z.coerce.number().positive(),
  date: z.string().min(1),
});

export async function repayLoanAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = repaySchema.parse({
    loanId: formData.get("loanId"),
    amount: formData.get("amount"),
    date: formData.get("date"),
  });

  const loan = await prisma.loan.findUniqueOrThrow({ where: { id: parsed.loanId } });
  const date = new Date(parsed.date);
  const category = await prisma.category.findFirst({ where: { name: "Account Transfer" } });
  const transferGroupId = crypto.randomUUID();

  const [, inTxn] = await prisma.$transaction([
    prisma.transaction.create({
      data: {
        accountId: loan.borrowerAccountId,
        direction: "OUT",
        amount: parsed.amount,
        categoryId: category?.id,
        date,
        description: "Loan repayment",
        transferGroupId,
        createdById: session.user.id,
      },
    }),
    prisma.transaction.create({
      data: {
        accountId: loan.lenderAccountId,
        direction: "IN",
        amount: parsed.amount,
        categoryId: category?.id,
        date,
        description: "Loan repayment",
        transferGroupId,
        createdById: session.user.id,
      },
    }),
  ]);

  await prisma.$transaction([
    prisma.loanEntry.create({
      data: {
        loanId: loan.id,
        amount: -parsed.amount,
        note: "Repayment",
        transactionId: inTxn.id,
        date,
      },
    }),
    prisma.loan.update({
      where: { id: loan.id },
      data: { outstanding: { decrement: parsed.amount } },
    }),
  ]);

  revalidatePath("/");
  revalidatePath("/loans");
  revalidatePath("/accounts");
}
