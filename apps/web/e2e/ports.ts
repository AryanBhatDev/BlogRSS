// Ports the e2e harness runs on. The web app's dev port (3100) is reused so a
// running `pnpm dev` must be stopped first; API and feed ports are e2e-only.
export const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 3100);
export const API_PORT = Number(process.env.E2E_API_PORT ?? 8180);
export const FEEDS_PORT = Number(process.env.E2E_FEEDS_PORT ?? 4510);

export const WEB_ORIGIN = `http://localhost:${WEB_PORT}`;
export const API_ORIGIN = `http://127.0.0.1:${API_PORT}`;
export const FEEDS_ORIGIN = `http://127.0.0.1:${FEEDS_PORT}`;

// The database start-api.sh drops and recreates on every run. Give each
// checkout its own (E2E_DB_NAME) to run several suites at once.
export const DB_NAME = process.env.E2E_DB_NAME ?? "blogrss_e2e";
if (!/^[a-z_][a-z0-9_]*$/.test(DB_NAME))
  throw new Error(`E2E_DB_NAME must be a plain identifier: ${DB_NAME}`);
