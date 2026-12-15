"use client";

import { useSyncExternalStore } from "react";
import { usedKeyboard } from "./input-modality";
import {
  PREFERENCES_COOKIE,
  PREFERENCES_MAX_AGE,
  type Preferences,
  parsePreferences,
  preferenceAttributes,
  serializePreferences,
} from "./preferences";

let current: Preferences | undefined;
const listeners = new Set<() => void>();

function savedPreferences(): Preferences {
  const cookie = document.cookie.split("; ").find((c) => c.startsWith(`${PREFERENCES_COOKIE}=`));
  return parsePreferences(cookie?.slice(PREFERENCES_COOKIE.length + 1));
}

/** Runs a colour change with every transition off, so the page switches at once. */
export function withoutTransitions(change: () => void) {
  const root = document.documentElement;
  root.toggleAttribute("data-switching", true);
  change();
  // Settle every style while transitions are still off.
  document.body.getBoundingClientRect();
  root.toggleAttribute("data-switching", false);
}

/** Applies a preference to the whole page now and saves it on this device. */
export function setPreference<K extends keyof Preferences>(key: K, value: Preferences[K]) {
  // Start from the cookie: another tab may have changed something else.
  const next = { ...savedPreferences(), [key]: value };
  current = next;
  // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API isn't in every browser yet.
  document.cookie = `${PREFERENCES_COOKIE}=${serializePreferences(next)}; path=/; max-age=${PREFERENCES_MAX_AGE}; samesite=lax`;
  const apply = () => {
    for (const [name, attribute] of Object.entries(preferenceAttributes(next))) {
      if (attribute === undefined) document.documentElement.removeAttribute(name);
      else document.documentElement.setAttribute(name, attribute);
    }
  };
  // Collapsing the sidebar is the one change that moves, unless a key did it.
  if (key === "sidebar" && !usedKeyboard()) apply();
  else withoutTransitions(apply);
  for (const listener of listeners) listener();
}

/** Calls back after any preference has been applied to the page. */
export function onPreferenceChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * One preference; re-renders only when that one changes. `initial` is what
 * the server read from the cookie, so the first HTML already shows it.
 */
export function usePreference<K extends keyof Preferences>(key: K, initial: Preferences[K]) {
  return useSyncExternalStore(
    onPreferenceChange,
    () => {
      current ??= savedPreferences();
      return current[key];
    },
    () => initial,
  );
}
