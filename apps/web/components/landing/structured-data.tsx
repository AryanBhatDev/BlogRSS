import { QUESTIONS } from "@/lib/landing/questions";
import { SITE_ORIGIN } from "@/lib/site";

const DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_ORIGIN}/#website`,
      name: "BlogRSS",
      url: `${SITE_ORIGIN}/`,
      inLanguage: "en",
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_ORIGIN}/#app`,
      name: "BlogRSS",
      url: `${SITE_ORIGIN}/`,
      image: `${SITE_ORIGIN}/landing/og.png`,
      description:
        "A feed reader that puts every new post from the blogs you follow in one river, each beside its blog's colour.",
      applicationCategory: "NewsApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires JavaScript",
      featureList: [
        "RSS, Atom and JSON Feed subscriptions",
        "OPML import and export",
        "Folders",
        "Full-text search",
        "Adjustable reading type",
      ],
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_ORIGIN}/#faq`,
      mainEntity: QUESTIONS.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ],
};

/** What the page says, as schema.org JSON-LD for search engines and AI answers. */
export function StructuredData() {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own constants, with < escaped.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(DATA).replace(/</g, "\\u003c") }}
    />
  );
}
