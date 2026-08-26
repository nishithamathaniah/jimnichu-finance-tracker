"use server";

import { auth } from "@/auth";
import { processDueRecurringRules, type PostedItem } from "@/lib/recurring";
import { revalidatePath } from "next/cache";

export async function syncRecurringAction(): Promise<PostedItem[]> {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const posted = await processDueRecurringRules();
  if (posted.length > 0) {
    revalidatePath("/");
    revalidatePath("/accounts");
    revalidatePath("/envelopes");
    revalidatePath("/reports");
  }
  return posted;
}
