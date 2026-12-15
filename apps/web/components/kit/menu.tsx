"use client";

import * as RadixMenu from "@radix-ui/react-dropdown-menu";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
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
  /** preventDefault() keeps the menu open. */
  onSelect: (event: Event) => void;
  destructive?: boolean;
}

export function MenuItem({ children, onSelect, destructive }: MenuItemProps) {
  return (
    <RadixMenu.Item
      className="kit-menu-item"
      data-destructive={destructive || undefined}
      onSelect={onSelect}
    >
      <span className="min-w-0 truncate">{children}</span>
    </RadixMenu.Item>
  );
}

export function MenuSeparator() {
  return <RadixMenu.Separator className="kit-menu-separator" />;
}

interface MenuChoicesProps<T extends string> {
  /** What is being chosen, shown above the choices. */
  label: string;
  value: T;
  choices: { value: T; label: string }[];
  onChoose: (value: T) => void;
}

/**
 * One choice out of several, the current one ticked. Can take the place of an
 * open menu's items (a submenu wouldn't fit on a phone): it then moves the
 * focus to the current choice.
 */
export function MenuChoices<T extends string>({
  label,
  value,
  choices,
  onChoose,
}: MenuChoicesProps<T>) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, []);
  return (
    <RadixMenu.RadioGroup ref={ref} aria-label={label} value={value}>
      <RadixMenu.Label className="kit-menu-label">{label}</RadixMenu.Label>
      {choices.map((choice) => (
        <RadixMenu.RadioItem
          key={choice.value}
          value={choice.value}
          className="kit-menu-item"
          onSelect={() => onChoose(choice.value)}
        >
          <span dir="auto" className="min-w-0 flex-1 truncate text-left">
            {choice.label}
          </span>
          <RadixMenu.ItemIndicator asChild>
            <svg aria-hidden viewBox="0 0 16 16" className="kit-menu-check">
              <path d="M3.5 8.5l3 3 6-7" />
            </svg>
          </RadixMenu.ItemIndicator>
        </RadixMenu.RadioItem>
      ))}
    </RadixMenu.RadioGroup>
  );
}
