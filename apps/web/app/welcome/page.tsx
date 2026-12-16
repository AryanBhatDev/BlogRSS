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
import "@/components/kit/segmented.css";
import "@/components/landing/landing.css";

export const metadata: Metadata = {
  title: "BlogRSS · A feed reader for the blogs you follow",
  description:
    "Subscribe to any blog's RSS, Atom or JSON feed and read every new post in one river, each beside its blog's colour. Free.",
  alternates: { canonical: "/" },
};

// Prebuilt: the proxy shows it at / to visitors with no session.
export const dynamic = "force-static";

export default function LandingPage() {
  return (
    <div className="lp-page">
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
