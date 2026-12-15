"use client";

import type { ReactNode } from "react";
import { Tooltip } from "@/components/kit/tooltip";
import type { Preferences } from "@/lib/preferences";
import { setPreference, usePreference } from "@/lib/preferences-browser";

/** Whether the sidebar is an icon rail now: collapsed, and not a phone's drawer. */
const isRail = () =>
  document.documentElement.dataset.sidebar === "rail" &&
  window.matchMedia("(min-width: 768px)").matches;

/** Names an icon in the rail. In the full sidebar the label is there to read. */
export function RailTooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip label={label} side="right" when={isRail}>
      {children}
    </Tooltip>
  );
}

/**
 * Collapses the desktop sidebar to a 48px rail and back, and remembers it on
 * this device. Only this button renders: the rail is an attribute on <html>
 * and the rest is CSS (shell.css).
 */
export function RailToggle({ initial }: { initial: Preferences["sidebar"] }) {
  const rail = usePreference("sidebar", initial) === "rail";
  const label = rail ? "Expand sidebar" : "Collapse sidebar";
  return (
    <Tooltip label={label} side="right">
      <button
        type="button"
        aria-label={label}
        aria-controls="sidebar"
        onClick={() => setPreference("sidebar", rail ? "full" : "rail")}
        className="icon-button touch-target size-control text-text-3 grid shrink-0 place-items-center rounded-md max-md:hidden"
      >
        <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none">
          <rect x="2" y="3" width="12" height="10" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M6 3v10" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
    </Tooltip>
  );
}
