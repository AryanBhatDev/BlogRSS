"use client";

import { useId } from "react";
import { Segmented } from "@/components/kit/segmented";
import type { Preferences } from "@/lib/preferences";
import { setPreference, usePreference } from "@/lib/preferences-browser";

interface PreferenceRowProps<K extends keyof Preferences> {
  preference: K;
  label: string;
  /** Only for what the label and choices can't say. */
  description?: string;
  options: readonly { value: Preferences[K]; label: string }[];
  /** What the server read for this device. */
  initial: Preferences[K];
}

/** A preference's name and its choices. Choosing applies and saves at once. */
export function PreferenceRow<K extends keyof Preferences>({
  preference,
  label,
  description,
  options,
  initial,
}: PreferenceRowProps<K>) {
  const id = useId();
  const value = usePreference(preference, initial);
  return (
    <div className="min-h-row flex items-center justify-between gap-4">
      <div className="min-w-0">
        <span id={id} className="text-text-2 font-medium">
          {label}
        </span>
        {description && <p className="text-text-3 text-xs">{description}</p>}
      </div>
      <Segmented
        labelledBy={id}
        value={value}
        options={options}
        onChange={(next) => setPreference(preference, next)}
      />
    </div>
  );
}
