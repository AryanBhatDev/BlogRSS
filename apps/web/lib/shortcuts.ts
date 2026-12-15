"use client";

import { useEffect } from "react";

/** Where single letters mean something else: typing, or finding a menu item. */
const TAKES_KEYS =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

/**
 * Single-letter shortcuts for the whole page. They leave the browser's own
 * shortcuts (any modifier but Shift), typing, open menus and dialogs, and a
 * held-down key alone. Give the control each key presses `aria-keyshortcuts`
 * and a `Kbd` hint.
 */
export function useShortcuts(keys: Record<string, () => void>) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing) return;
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
