import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resetAllData } from "@/lib/seed";

// Wipes every account, category, envelope, recurring rule, transaction,
// and loan, then rebuilds the household structure from scratch — the
// two User rows (and their passwords) are untouched, so both logins
// keep working. There is no undo, so this requires both the admin
// secret AND the exact confirmation phrase in the body, not just the
// secret — a stray request hitting this endpoint should not be able to
// wipe real data by accident.
const CONFIRM_PHRASE = "WIPE EVERYTHING";

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (!process.env.ADMIN_SEED_SECRET || authHeader !== `Bearer ${process.env.ADMIN_SEED_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (body?.confirm !== CONFIRM_PHRASE) {
    return NextResponse.json(
      { error: `Missing or wrong confirmation. Send { "confirm": "${CONFIRM_PHRASE}" }.` },
      { status: 400 },
    );
  }

  const result = await resetAllData(prisma);
  return NextResponse.json(result);
}
