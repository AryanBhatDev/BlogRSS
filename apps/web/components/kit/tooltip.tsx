"use client";

import * as RadixTooltip from "@radix-ui/react-tooltip";
import { type ReactNode, useState } from "react";
import "./tooltip.css";

/**
 * Tooltips wait 500ms on first hover, then open instantly while the pointer
 * moves between triggers (DESIGN-DIRECTIONS.md 4.3).
 */
export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <RadixTooltip.Provider delayDuration={500} skipDelayDuration={300}>
      {children}
    </RadixTooltip.Provider>
  );
}

interface TooltipProps {
  label: ReactNode;
  /** The trigger. Must accept a ref and spread its props onto a focusable element. */
  children: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  /** Asked when the tooltip is about to open; return false to stay closed. */
  when?: () => boolean;
}

export function Tooltip({ label, children, side = "top", when }: TooltipProps) {
  const [open, setOpen] = useState(false);
  return (
    <RadixTooltip.Root open={open} onOpenChange={(next) => setOpen(next && (when?.() ?? true))}>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content className="kit-tooltip" side={side} sideOffset={6}>
          {label}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  );
}

/** True when the element's text is cut off (truncated or line-clamped), so a tooltip should show it whole. */
export function isTruncated(element: HTMLElement | null): boolean {
  return (
    !!element &&
    (element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight)
  );
}
