import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "FESTRA — Sponsorship Growth Command Centre",
  description: "Where the sponsorship book stands, why, what blocks the target, what to do next, and whether the action worked.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${GeistSans.variable} ${GeistMono.variable} ${GeistSans.className} antialiased`}>{children}</body>
    </html>
  );
}
