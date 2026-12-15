import { createApiClient } from "./client";

// How long an opened page may take to answer before this one gives up on it.
const LEAVING_MS = 10_000;
let leftAt = Number.NEGATIVE_INFINITY;
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    leftAt = Date.now();
  });
}

/**
 * Sends the reader to login, to come back to the page they were on. If they
 * are already opening another page, that one asks for the login: going now
 * would cancel it and bring them back to the wrong place. This page is still
 * here after a while only if the other never opened (it was stopped, say).
 */
export function goToLogin() {
  const wait = leftAt + LEAVING_MS - Date.now();
  if (wait > 0) {
    setTimeout(goToLogin, wait);
    return;
  }
  const here = window.location.pathname + window.location.search;
  window.location.assign(`/login?next=${encodeURIComponent(here)}`);
}

/** The API client for client components. One per tab, so renewals are shared. */
export const api = createApiClient({ onSessionLost: goToLogin });
