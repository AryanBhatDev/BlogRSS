import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ReactScan } from "@/components/react-scan";
import "./globals.css";

export const metadata: Metadata = {
  title: "BlogRSS",
  description: "A calm, colourful place to read the blogs you follow.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      data-palette="tide"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-bg-0 text-text-1 font-sans text-sm antialiased">
        {process.env.NODE_ENV === "development" && <ReactScan />}
        {children}
      </body>
    </html>
  );
}
