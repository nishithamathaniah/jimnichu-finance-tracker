import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resetUserPassword } from "@/lib/seed";

// Companion to /api/admin/seed for when the one-time seed credentials
// were lost, mistyped, or garbled in copying — generates and sets a
// fresh password for one user, returned once in the response. Same
// protection as the seed endpoint: a bearer ADMIN_SEED_SECRET, since
// there's no session to check before the first successful login either.
export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (!process.env.ADMIN_SEED_SECRET || authHeader !== `Bearer ${process.env.ADMIN_SEED_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email : undefined;
  if (!email) {
    return NextResponse.json({ error: "Missing email" }, { status: 400 });
  }

  const result = await resetUserPassword(prisma, email);
  if (!result) {
    return NextResponse.json({ error: "No user with that email" }, { status: 404 });
  }
  return NextResponse.json(result);
}
