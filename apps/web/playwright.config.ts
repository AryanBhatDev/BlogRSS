import { defineConfig, devices } from "@playwright/test";
import {
  API_ORIGIN,
  API_PORT,
  DB_NAME,
  FEEDS_ORIGIN,
  FEEDS_PORT,
  WEB_ORIGIN,
  WEB_PORT,
} from "./e2e/ports";

// The real web app against the real Go API, a fresh Postgres database and a
// local feed server. `pnpm e2e` at the repo root starts Postgres first.
export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // CI also writes the HTML report, uploaded when the suite fails.
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: WEB_ORIGIN, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      name: "feeds",
      command: "node e2e/feed-server.mjs",
      url: `${FEEDS_ORIGIN}/health`,
      env: { FEEDS_PORT: String(FEEDS_PORT) },
      reuseExistingServer: false,
    },
    {
      name: "api",
      // Drops and recreates the e2e database (DB_NAME), migrates it, then runs
      // the API binary.
      command: "./e2e/start-api.sh",
      url: `${API_ORIGIN}/api/v1/ready`,
      env: {
        PORT: String(API_PORT),
        DATABASE_URL: `postgres://blogrss:blogrss@localhost:5436/${DB_NAME}?sslmode=disable`,
        JWT_SECRET: "e2e-only-secret-e2e-only-secret-e2e-only",
        COOKIE_SECURE: "false",
        ALLOW_PRIVATE_FEEDS: "true",
        TRUSTED_PROXIES: "127.0.0.1,::1",
        // Published test posts reach the river within a second or two.
        FEED_REFRESH_INTERVAL: "1s",
      },
      timeout: 120_000,
      reuseExistingServer: false,
    },
    {
      name: "web",
      // A production build: the /api rewrite target is fixed at build time.
      command: `pnpm exec next build && pnpm exec next start --port ${WEB_PORT}`,
      url: WEB_ORIGIN,
      // NEXT_PUBLIC_RENDER_PROBE counts shell renders (lib/render-probe.ts);
      // NEXT_PUBLIC_RIVER_POLL_MS: the river looks for new posts every second.
      env: { API_ORIGIN, NEXT_PUBLIC_RENDER_PROBE: "1", NEXT_PUBLIC_RIVER_POLL_MS: "1000" },
      timeout: 240_000,
      reuseExistingServer: false,
    },
  ],
});
