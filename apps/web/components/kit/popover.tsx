"use client";

import * as RadixPopover from "@radix-ui/react-popover";
import type { ReactNode } from "react";
import { useOpenings } from "./use-openings";
import "./menu.css";

interface PopoverProps {
  /** The trigger. Must accept a ref and spread its props onto a button. */
  trigger: ReactNode;
  children: ReactNode;
  /** The popover's accessible name. */
  label: string;
  align?: "start" | "end";
}

/**
 * A popover anchored to its trigger (DESIGN-DIRECTIONS.md 4.3). Opening it
 * focuses the checked radio if it holds a radio group, else its first control.
 */
export function Popover({ trigger, children, label, align = "start" }: PopoverProps) {
  const { openings, keyboard, from, contentRef, onOpenChange, onceClosed } = useOpenings();
  return (
    <RadixPopover.Root onOpenChange={onOpenChange}>
      <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          key={openings}
          ref={contentRef}
          className="kit-popover"
          style={from}
          data-keyboard={keyboard || undefined}
          aria-label={label}
          align={align}
          sideOffset={4}
          collisionPadding={8}
          onOpenAutoFocus={(event) => {
            const content = event.currentTarget as HTMLElement | null;
            const checked = content?.querySelector<HTMLInputElement>("input:checked");
            if (!checked) return;
            event.preventDefault();
            checked.focus();
          }}
          onCloseAutoFocus={(event) => onceClosed(event)}
        >
          {children}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}
