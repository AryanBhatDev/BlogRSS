"use client";

import { useEffect } from "react";
import { usePreference } from "./preferences-browser";

/** Where single letters mean something else: typing, or finding a menu item. */
const TAKES_KEYS =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

/**
 * Single-letter shortcuts for the whole page. They leave the browser's own
 * shortcuts (any modifier but Shift), typing, open menus and dialogs, and a
 * held-down key alone, and do nothing once the reader turns them off in
 * Settings (WCAG 2.1.4). Give the control each key presses
 * `aria-keyshortcuts={useShortcutName("s")}` and a `Kbd` hint.
 */
export function useShortcuts(keys: Record<string, () => void>) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing) return;
      if (document.documentElement.dataset.shortcuts === "off") return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(TAKES_KEYS)) return;
      const press = keys[event.key.toLowerCase()];
      if (!press) return;
      event.preventDefault();
      press();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [keys]);
}

/** The value for a control's `aria-keyshortcuts`: none while shortcuts are off. */
export function useShortcutName(key: string) {
  // The first HTML can't know here; a saved "off" takes it away on hydration.
  return usePreference("shortcuts", "on") === "on" ? key : undefined;
}
