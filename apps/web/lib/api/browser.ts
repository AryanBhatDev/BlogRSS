import { createApiClient } from "./client";

/** Sends the reader to login, to come back to the page they were on. */
export function goToLogin() {
  const here = window.location.pathname + window.location.search;
  window.location.assign(`/login?next=${encodeURIComponent(here)}`);
}

/** The API client for client components. One per tab, so renewals are shared. */
export const api = createApiClient({ onSessionLost: goToLogin });
