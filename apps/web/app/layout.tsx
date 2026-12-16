import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ReactScan } from "@/components/react-scan";
import { SchemeWatcher } from "@/components/settings/scheme-watcher";
import { PREFERENCES_SCRIPT } from "@/lib/preferences-script";
import "./globals.css";

export const metadata: Metadata = {
  title: "BlogRSS",
  description: "A calm, colourful place to read the blogs you follow.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Android: the keyboard shrinks 100dvh, so nothing ends up under it.
  interactiveWidget: "resizes-content",
};

/**
 * The saved palette, mode and article type reach <html> from an inline script
 * before the first paint, so nothing flashes. The layout reads no cookie, so
 * pages that need none (the landing page) can be prebuilt.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: our own constant, built from the preference lists. */}
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_SCRIPT }} />
      </head>
      <body className="bg-bg-0 text-text-1 font-sans text-sm antialiased">
        {process.env.NODE_ENV === "development" && <ReactScan />}
        <SchemeWatcher />
        {children}
      </body>
    </html>
  );
}
