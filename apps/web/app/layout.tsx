import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ReactScan } from "@/components/react-scan";
import { SchemeWatcher } from "@/components/settings/scheme-watcher";
import { preferenceAttributes } from "@/lib/preferences";
import { getPreferences } from "@/lib/preferences-server";
import { SITE_ORIGIN } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: "BlogRSS",
  description: "A calm, colourful place to read the blogs you follow.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Android: the keyboard shrinks 100dvh, so nothing ends up under it.
  interactiveWidget: "resizes-content",
};

/** The saved palette, mode and article type are in the first HTML, so nothing flashes. */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const preferences = await getPreferences();
  return (
    <html
      lang="en"
      {...preferenceAttributes(preferences)}
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-bg-0 text-text-1 font-sans text-sm antialiased">
        {process.env.NODE_ENV === "development" && <ReactScan />}
        <SchemeWatcher />
        {children}
      </body>
    </html>
  );
}
