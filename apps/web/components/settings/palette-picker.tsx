"use client";

import { useId } from "react";
import type { Preferences } from "@/lib/preferences";
import { setPreference, usePreference } from "@/lib/preferences-browser";
import "./palette-picker.css";

const PALETTES: readonly { value: Preferences["palette"]; label: string }[] = [
  { value: "tide", label: "Tide" },
  { value: "graphite", label: "Graphite" },
  { value: "paper", label: "Paper" },
  { value: "moss", label: "Moss" },
  { value: "dusk", label: "Dusk" },
];

/** Each palette drawn in its own colours, in the mode the app is in now. */
export function PalettePicker({ initial }: { initial: Preferences["palette"] }) {
  const id = useId();
  const value = usePreference("palette", initial);
  return (
    <div>
      <span id={id} className="text-text-2 font-medium">
        Palette
      </span>
      <div role="radiogroup" aria-labelledby={id} className="mt-2 grid grid-cols-5 gap-2 sm:gap-4">
        {PALETTES.map((palette) => (
          <label key={palette.value} className="palette-option">
            <input
              type="radio"
              className="sr-only"
              name={id}
              value={palette.value}
              checked={palette.value === value}
              onChange={() => setPreference("palette", palette.value)}
            />
            <Swatch palette={palette.value} />
            <span className="palette-name mt-2 block text-center font-medium">{palette.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

/** The app in miniature: the window, its panel, a title, a line of text and the accent. */
function Swatch({ palette }: { palette: Preferences["palette"] }) {
  return (
    <span aria-hidden data-palette={palette} className="palette-swatch bg-bg-0 block h-16 p-2">
      <span className="bg-bg-2 border-line-2 relative flex h-full flex-col gap-1.5 rounded-xs border p-2">
        <span className="bg-text-1 h-1 w-3/4 rounded-full" />
        <span className="bg-text-4 h-1 w-1/2 rounded-full" />
        <span className="bg-accent h-1 w-1/4 rounded-full" />
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="palette-tick text-accent-text absolute right-1 bottom-1 size-4"
          fill="none"
        >
          <path
            d="M3.5 8.5l3 3 6-7"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </span>
  );
}
