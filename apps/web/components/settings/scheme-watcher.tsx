"use client";

import { useEffect } from "react";
import { withoutTransitions } from "@/lib/preferences-browser";

/**
 * CSS follows the device's light or dark setting by itself; this only keeps
 * hover transitions from turning the switch into a fade.
 */
export function SchemeWatcher() {
  useEffect(() => {
    const dark = window.matchMedia("(prefers-color-scheme: dark)");
    const settle = () => withoutTransitions(() => undefined);
    dark.addEventListener("change", settle);
    return () => dark.removeEventListener("change", settle);
  }, []);
  return null;
}
