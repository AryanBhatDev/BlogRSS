import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/site";

/** The pages anyone can open. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/register", "/login"].map((path) => ({ url: `${SITE_ORIGIN}${path}` }));
}
