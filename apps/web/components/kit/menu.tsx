"use client";

import * as RadixMenu from "@radix-ui/react-dropdown-menu";
import { type ReactNode, useRef, useState } from "react";
import "./menu.css";

interface MenuProps {
  /** The trigger. Must accept a ref and spread its props onto a button. */
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "end";
  /** Called as the menu closes; preventDefault() keeps focus where an item put it. */
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * A dropdown menu (DESIGN-DIRECTIONS.md 4.3). Opened by pointer it scales in
 * from the trigger; opened by keyboard it only fades, quickly.
 */
export function Menu({ trigger, children, align = "end", onCloseAutoFocus }: MenuProps) {
  const [keyboard, setKeyboard] = useState(false);
  // Reopening during the exit animation would revive the closing content, whose
  // focus handling is already over, and it would close itself again. A new key
  // per opening mounts a fresh menu instead.
  const [openings, setOpenings] = useState(0);
  const open = useRef(false);
  return (
    <RadixMenu.Root
      modal={false}
      onOpenChange={(next) => {
        open.current = next;
        if (next) setOpenings((n) => n + 1);
      }}
    >
      <RadixMenu.Trigger
        asChild
        onPointerDown={() => setKeyboard(false)}
        onKeyDown={() => setKeyboard(true)}
      >
        {trigger}
      </RadixMenu.Trigger>
      <RadixMenu.Portal>
        <RadixMenu.Content
          key={openings}
          className="kit-menu"
          align={align}
          sideOffset={4}
          collisionPadding={8}
          data-keyboard={keyboard || undefined}
          onCloseAutoFocus={(event) => {
            // The menu is open again: its new content has the focus.
            if (open.current) event.preventDefault();
            else onCloseAutoFocus?.(event);
          }}
        >
          {children}
        </RadixMenu.Content>
      </RadixMenu.Portal>
    </RadixMenu.Root>
  );
}

interface MenuItemProps {
  children: ReactNode;
  onSelect: () => void;
  destructive?: boolean;
}

export function MenuItem({ children, onSelect, destructive }: MenuItemProps) {
  return (
    <RadixMenu.Item
      className="kit-menu-item"
      data-destructive={destructive || undefined}
      onSelect={onSelect}
    >
      {children}
    </RadixMenu.Item>
  );
}

export function MenuSeparator() {
  return <RadixMenu.Separator className="kit-menu-separator" />;
}
