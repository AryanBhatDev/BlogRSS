import type { Metadata } from "next";
import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { FinalCta } from "@/components/landing/final-cta";
import { Formats } from "@/components/landing/formats";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Reading } from "@/components/landing/reading";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { StructuredData } from "@/components/landing/structured-data";
import "@/components/kit/segmented.css";
import "@/components/landing/landing.css";

const title = "BlogRSS · A feed reader for the blogs you follow";
const description =
  "Subscribe to any blog's RSS, Atom or JSON feed and read every new post in one river, each beside its blog's colour. Free.";
const image = {
  url: "/landing/og.png",
  width: 1200,
  height: 630,
  alt: "BlogRSS, a feed reader for the blogs you follow, each in its own colour",
};

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "BlogRSS",
    title,
    description,
    images: [image],
  },
  twitter: { card: "summary_large_image", title, description, images: [image] },
  // Search and AI answers may quote as much as they like and show the full preview.
  robots: {
    index: true,
    follow: true,
    "max-snippet": -1,
    "max-image-preview": "large",
    "max-video-preview": -1,
  },
};

// Prebuilt: the proxy shows it at / to visitors with no session.
export const dynamic = "force-static";

export default function LandingPage() {
  return (
    <div className="lp-page">
      <StructuredData />
      <a href="#main" className="lp-skip">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <Hero />
        <Formats />
        <HowItWorks />
        <Features />
        <Reading />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
