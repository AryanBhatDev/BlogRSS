import type { NextConfig } from "next";

// The Go API. The browser only ever talks to this app's origin: /api/* is
// proxied there, so session cookies behave the same as behind production
// nginx. Read at build time.
const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  // A self-contained server for the Docker image (apps/web/Dockerfile).
  output: "standalone",
  reactCompiler: true,
  // Adding a blog can take the API up to 45s. The proxy's default of 30s would
  // cut it off before the API can say the site took too long.
  experimental: { proxyTimeout: 60_000 },
  transpilePackages: ["@repo/api-types"],
  // Resolve generateMetadata before the page, for every visitor. Streamed
  // metadata (Next's default for browsers) commits a client navigation's page
  // first and its <title> a moment later, so the reading view had no <title>
  // while j or k opened the next post. Pages that generate metadata await the
  // same data anyway (posts/[postId] shares one cached fetch).
  htmlLimitedBots: /.*/,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
