import type { NextConfig } from "next";

// The Go API. The browser only ever talks to this app's origin: /api/* is
// proxied there, so session cookies behave the same as behind production
// nginx. Read at build time.
const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  reactCompiler: true,
  transpilePackages: ["@repo/api-types"],
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
