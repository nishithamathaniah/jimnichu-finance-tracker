"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const openingBalanceSchema = z.object({
  accountId: z.string().min(1),
  openingBalance: z.coerce.number(),
  openingDate: z.string().min(1),
});

// Sets the known starting balance for an account "as of" a date — every
// transaction from that date forward layers on top of it. Use this once
// after seeding (real balances are unknown) and again any time a
// statement gives you a fresh, trusted starting point.
export async function setOpeningBalanceAction(formData: FormData) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const parsed = openingBalanceSchema.parse({
    accountId: formData.get("accountId"),
    openingBalance: formData.get("openingBalance"),
    openingDate: formData.get("openingDate"),
  });

  await prisma.account.update({
    where: { id: parsed.accountId },
    data: {
      openingBalance: parsed.openingBalance,
      openingDate: new Date(parsed.openingDate),
    },
  });

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath(`/accounts/${parsed.accountId}`);
}
