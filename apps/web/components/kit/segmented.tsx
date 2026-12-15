"use client";

import { useId } from "react";
import "./segmented.css";

interface SegmentedProps<T extends string> {
  /** The id of the visible text that names the group. */
  labelledBy: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** Two or three choices side by side. Native radios, so the arrow keys move the choice. */
export function Segmented<T extends string>({
  labelledBy,
  value,
  options,
  onChange,
}: SegmentedProps<T>) {
  const name = useId();
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="kit-segmented">
      {options.map((option) => (
        <label key={option.value} className="kit-segmented-item">
          <input
            type="radio"
            className="sr-only"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
