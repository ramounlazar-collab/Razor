import type { Metadata } from "next";
import "./globals.css";
import { NavLink } from "@/components/NavLink";

export const metadata: Metadata = {
  title: "Research Watchlist",
  description: "Single-user equity research watchlist — ASX building products / industrials / resources",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <body>
        <nav className="app-nav">
          <span className="brand">Research Watchlist</span>
          <NavLink href="/">Dashboard</NavLink>
          <NavLink href="/watchlist">Watchlist</NavLink>
          <NavLink href="/parcels">CGT Parcels</NavLink>
          <NavLink href="/earnings">Earnings</NavLink>
          <NavLink href="/settings">Settings</NavLink>
        </nav>
        <main className="app-main">{children}</main>
      </body>
    </html>
  );
}
