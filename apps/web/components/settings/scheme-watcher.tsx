"use client";

import { useEffect } from "react";
import { onPreferenceChange, withoutTransitions } from "@/lib/preferences-browser";

/**
 * Colours the phone's status and address bars like the page: the same --bg-0
 * as <html>, read from it so it follows the palette and the mode.
 */
function matchBrowserBars() {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.append(meta);
  }
  meta.content = getComputedStyle(document.documentElement).backgroundColor;
}

/**
 * CSS follows the device's light or dark setting by itself; this only keeps
 * hover transitions from turning the switch into a fade, and the browser's own
 * bars in the page's colour.
 */
export function SchemeWatcher() {
  useEffect(() => {
    const dark = window.matchMedia("(prefers-color-scheme: dark)");
    const settle = () => {
      withoutTransitions(() => undefined);
      matchBrowserBars();
    };
    matchBrowserBars();
    dark.addEventListener("change", settle);
    const unsubscribe = onPreferenceChange(matchBrowserBars);
    return () => {
      dark.removeEventListener("change", settle);
      unsubscribe();
    };
  }, []);
  return null;
}
