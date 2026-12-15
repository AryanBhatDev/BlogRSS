"use client";

import { useEffect } from "react";
import { api } from "@/lib/api/browser";
import { returnPath } from "@/lib/api/return-path";

/**
 * The access cookie has expired but the refresh token may still be good:
 * renew in the browser (only it can send the refresh cookie) and go back to
 * the page, or on to login if the session is over.
 */
export function Renew() {
  useEffect(() => {
    const next = returnPath(new URLSearchParams(window.location.search).get("next"));
    void api.renew().then((renewed) => {
      window.location.replace(renewed ? next : `/login?next=${encodeURIComponent(next)}`);
    });
  }, []);
  return null;
}
