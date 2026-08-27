// WhatsApp sending, isolated behind one function so the provider can be
// swapped without touching the reminder logic that calls it.
//
// Default: CallMeBot (https://www.callmebot.com/blog/free-api-whatsapp-messages/)
// — free, no business account or phone verification, but each recipient
// has to opt in once: add the CallMeBot contact in WhatsApp, send it
// "I allow callmebot to send me messages", and it replies with an API
// key. Rate-limited and unofficial — fine for two people's bill
// reminders, not for anything higher-volume or business-critical.
//
// To switch providers later (e.g. Twilio's WhatsApp Business API),
// replace the body of sendWhatsApp — everything in reminders.ts and the
// cron route stays the same.

export type WhatsAppRecipient = {
  name: string;
  phone: string;
  apiKey: string;
};

export function getConfiguredRecipients(): WhatsAppRecipient[] {
  const recipients: WhatsAppRecipient[] = [];
  if (process.env.NICHU_WHATSAPP_PHONE && process.env.NICHU_CALLMEBOT_APIKEY) {
    recipients.push({
      name: "Nichu",
      phone: process.env.NICHU_WHATSAPP_PHONE,
      apiKey: process.env.NICHU_CALLMEBOT_APIKEY,
    });
  }
  if (process.env.JIM_WHATSAPP_PHONE && process.env.JIM_CALLMEBOT_APIKEY) {
    recipients.push({
      name: "Jim",
      phone: process.env.JIM_WHATSAPP_PHONE,
      apiKey: process.env.JIM_CALLMEBOT_APIKEY,
    });
  }
  return recipients;
}

export async function sendWhatsApp(recipient: WhatsAppRecipient, message: string): Promise<boolean> {
  const url = new URL("https://api.callmebot.com/whatsapp.php");
  url.searchParams.set("phone", recipient.phone);
  url.searchParams.set("text", message);
  url.searchParams.set("apikey", recipient.apiKey);

  try {
    const res = await fetch(url.toString(), { method: "GET" });
    return res.ok;
  } catch {
    return false;
  }
}
