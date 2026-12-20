
import type { Metadata } from "next";
import Link from "next/link";
import { NAV } from "@/lib/nav";
import NotificationBell from "@/components/NotificationBell";
import { AuthStatus } from "./auth-status";
import { OnlineBadge } from "./online-badge";
import "./globals.css";

export const metadata: Metadata = {
  title: "Campus Shop",
  description: "CS425 team project: online shop for the university",
};

export default function RootLayout({
  children,
}: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <header className="topbar">
          <Link href="/" className="brand">
            Campus Shop
          </Link>

          <nav className="menu">
            {NAV.map((group) => (
              <details key={group.owner} name="menu">
                <summary>{group.owner}</summary>

                <div className="dropdown">
                  {group.links.map((l) => (
                    <Link key={l.href} href={l.href}>
                      {l.label}
                    </Link>
                  ))}
                </div>
              </details>
            ))}
          </nav>

          <div className="topbar-right">
            <NotificationBell />
            <OnlineBadge />
            <AuthStatus />
          </div>
        </header>

        <main className="container">
          {children}
        </main>
      </body>
    </html>
  );
}
