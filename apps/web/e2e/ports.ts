// Ports the e2e harness runs on. The web app's dev port (3100) is reused so a
// running `pnpm dev` must be stopped first; API and feed ports are e2e-only.
export const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 3100);
export const API_PORT = Number(process.env.E2E_API_PORT ?? 8180);
export const FEEDS_PORT = Number(process.env.E2E_FEEDS_PORT ?? 4510);

export const WEB_ORIGIN = `http://localhost:${WEB_PORT}`;
export const API_ORIGIN = `http://127.0.0.1:${API_PORT}`;
export const FEEDS_ORIGIN = `http://127.0.0.1:${FEEDS_PORT}`;
