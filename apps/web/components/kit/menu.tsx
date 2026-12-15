"use client";

import * as RadixMenu from "@radix-ui/react-dropdown-menu";
import { type ReactNode, useState } from "react";
import { useOpenings } from "./use-openings";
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
  const { openings, onOpenChange, onceClosed } = useOpenings();
  return (
    <RadixMenu.Root modal={false} onOpenChange={onOpenChange}>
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
          onCloseAutoFocus={(event) => onceClosed(event, onCloseAutoFocus)}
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
