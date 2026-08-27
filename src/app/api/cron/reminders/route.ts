import { NextResponse } from "next/server";
import { getDueReminders, markReminderSent } from "@/lib/reminders";
import { getConfiguredRecipients, sendWhatsApp } from "@/lib/whatsapp";

// Fired daily by Vercel Cron (see vercel.json). Vercel adds
// `Authorization: Bearer $CRON_SECRET` automatically when that env var
// is set — this route rejects anything else so it can't be hit publicly
// and spammed. It's listed as public in src/proxy.ts since Vercel's
// invocation has no browser session to authenticate with.
export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const recipients = getConfiguredRecipients();
  const due = await getDueReminders();

  const results = [];
  for (const reminder of due) {
    const sendOutcomes = await Promise.all(
      recipients.map(async (r) => ({ name: r.name, ok: await sendWhatsApp(r, reminder.message) })),
    );
    await markReminderSent(reminder.ruleId);
    results.push({ ruleId: reminder.ruleId, message: reminder.message, sendOutcomes });
  }

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    recipientsConfigured: recipients.length,
    remindersDue: due.length,
    results,
  });
}
