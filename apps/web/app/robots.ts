import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/site";

/**
 * Crawlers welcome by name. The rules are the same as for everyone; naming
 * them states that search, AI answers and AI training may all read the site.
 * Google-Extended and Applebot-Extended are permissions, not crawlers.
 */
const WELCOME_CRAWLERS = [
  // Search, which also feeds AI Overviews, AI Mode and Copilot
  "Googlebot",
  "Bingbot",
  "Applebot",
  "DuckDuckBot",
  // AI search indexes
  "OAI-SearchBot",
  "Claude-SearchBot",
  "PerplexityBot",
  "DuckAssistBot",
  // Pages fetched because someone asked an assistant
  "ChatGPT-User",
  "Claude-User",
  "Perplexity-User",
  "MistralAI-User",
  "meta-externalfetcher",
  // Training and grounding
  "GPTBot",
  "ClaudeBot",
  "Google-Extended",
  "Applebot-Extended",
  "meta-externalagent",
  "Amazonbot",
  "CCBot",
];

// The API, and pages that only pass a reader on. Pages behind the login redirect there.
const PRIVATE = ["/api/", "/renew"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      // A crawler with its own group ignores the * one, so it's repeated in full.
      { userAgent: WELCOME_CRAWLERS, allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  };
}
