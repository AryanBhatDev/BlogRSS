"use client";

import { useId } from "react";
import { Segmented } from "@/components/kit/segmented";
import type { Preferences } from "@/lib/preferences";
import { setPreference, usePreference } from "@/lib/preferences-browser";

interface PreferenceRowProps<K extends keyof Preferences> {
  preference: K;
  label: string;
  options: readonly { value: Preferences[K]; label: string }[];
  /** What the server read for this device. */
  initial: Preferences[K];
}

/** A preference's name and its choices. Choosing applies and saves at once. */
export function PreferenceRow<K extends keyof Preferences>({
  preference,
  label,
  options,
  initial,
}: PreferenceRowProps<K>) {
  const id = useId();
  const value = usePreference(preference, initial);
  return (
    <div className="min-h-row flex items-center justify-between gap-4">
      <span id={id} className="text-text-2 font-medium">
        {label}
      </span>
      <Segmented
        labelledBy={id}
        value={value}
        options={options}
        onChange={(next) => setPreference(preference, next)}
      />
    </div>
  );
}
