"use client";

import { FEED_COLORS, type FeedColor } from "@repo/api-types/feed-colors";
import { useId } from "react";
import { FeedDot } from "@/components/feed/feed-dot";
import { Popover } from "@/components/kit/popover";

const NAMES: Record<FeedColor, string> = {
  red: "Red",
  orange: "Orange",
  amber: "Amber",
  lime: "Lime",
  green: "Green",
  teal: "Teal",
  cyan: "Cyan",
  blue: "Blue",
  violet: "Violet",
  pink: "Pink",
};

interface ColourPickerProps {
  /** The subscription's title, for the button's name. */
  title: string;
  color: string;
  onPick: (color: FeedColor) => void;
}

/**
 * The feed's dot as a button that opens the 10 feed colours, each with its
 * name. Picking applies at once and leaves the picker open, so colours can be
 * compared against the list behind it.
 */
export function ColourPicker({ title, color, onPick }: ColourPickerProps) {
  const group = useId();
  return (
    <Popover
      label={`Colour of ${title}`}
      trigger={
        <button type="button" className="sub-icon-button -mx-1.5" aria-label={`Colour of ${title}`}>
          <FeedDot color={color} />
        </button>
      }
    >
      <div role="radiogroup" aria-label="Colour" className="sub-colours">
        {FEED_COLORS.map((name) => (
          <label key={name} className="sub-colour">
            <input
              type="radio"
              name={group}
              value={name}
              checked={name === color}
              onChange={() => onPick(name)}
              className="sr-only"
            />
            <FeedDot color={name} />
            <span className="flex-1">{NAMES[name]}</span>
            <svg aria-hidden viewBox="0 0 16 16" className="sub-colour-check">
              <path d="M3.5 8.5l3 3 6-7" />
            </svg>
          </label>
        ))}
      </div>
    </Popover>
  );
}
