"use client";

import { useEffect } from "react";

/**
 * Highlights re-renders in development. The import is dynamic and sits behind
 * a NODE_ENV check that the build replaces with a constant, so production
 * bundles contain no react-scan code at all.
 */
export function ReactScan() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    void import("react-scan").then(({ scan }) => scan({ enabled: true }));
  }, []);
  return null;
}
