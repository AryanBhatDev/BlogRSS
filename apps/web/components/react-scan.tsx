"use client";

import { useEffect } from "react";
// react-scan must load before React, so this file is the first import in app/layout.tsx.
import { scan } from "react-scan";

/** Highlights re-renders in development. Rendered only when NODE_ENV is development. */
export function ReactScan() {
  useEffect(() => {
    scan({ enabled: true });
  }, []);
  return null;
}
