import { NextResponse } from "next/server";
import { auth } from "@/auth";

// Next.js 16 renamed `middleware.ts` -> `proxy.ts` (the `middleware` export
// is now `proxy`). See node_modules/next/dist/docs/.../version-16.md.
export const proxy = auth((req) => {
  const isLoggedIn = !!req.auth;
  const { pathname } = req.nextUrl;
  // /api/cron has no browser session to check — it's invoked by Vercel
  // Cron and authenticates itself via CRON_SECRET instead (see that route).
  // /api/admin and /admin are the same story for one-off bootstrap calls
  // (e.g. the seed endpoint/page) — no user exists yet to have a session,
  // so they authenticate via ADMIN_SEED_SECRET instead (see that route).
  const isPublic =
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/cron") ||
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/admin");

  if (!isLoggedIn && !isPublic) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isLoggedIn && pathname.startsWith("/login")) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
