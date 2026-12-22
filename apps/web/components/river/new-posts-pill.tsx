"use client";

import type { MouseEvent } from "react";
import { FeedDot } from "@/components/feed/feed-dot";
import "./river.css";

/** The pill itself, for the river and for the landing page's demo. */
export function NewPostsPill({
  colors,
  label,
  onClick,
  tabIndex,
}: {
  colors: string[];
  label: string;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  tabIndex?: number;
}) {
  return (
    <div className="river-new">
      <button type="button" className="river-new-pill" onClick={onClick} tabIndex={tabIndex}>
        {colors.map((color, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: two arriving feeds may share a colour.
          <FeedDot key={i} color={color} />
        ))}
        <span className="ml-1">{label}</span>
      </button>
    </div>
  );
}
