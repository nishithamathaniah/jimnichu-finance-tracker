import type { Metadata } from "next";
import { Geist, Geist_Mono, Fraunces } from "next/font/google";
import "./globals.css";
import { auth } from "@/auth";
import { NavBar } from "@/components/nav-bar";
import { BottomNav } from "@/components/bottom-nav";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// A quiet serif for page titles and headline numbers only — everything
// else (forms, tables, money) stays in Geist Sans for legibility. The
// contrast between the two is what makes the app read as considered
// rather than a stock UI-kit default.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["opsz", "SOFT", "WONK"],
});

export const metadata: Metadata = {
  title: "Jim & Nichu Finance Tracker",
  description: "Shared household finance tracker",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const session = await auth();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--page)] text-[var(--ink-primary)]">
        {session?.user && <NavBar userName={session.user.name ?? ""} />}
        <div className={session?.user ? "flex-1 pb-24" : "flex-1"}>{children}</div>
        {session?.user && <BottomNav />}
      </body>
    </html>
  );
}
