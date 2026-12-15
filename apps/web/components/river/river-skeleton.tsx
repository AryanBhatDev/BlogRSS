"use client";

import { useEffect, useState } from "react";
import "./river.css";

const ROWS = 8;
// Widths vary so the column reads as text, not a grid of bars.
const TITLE = ["w-3/5", "w-2/5", "w-1/2", "w-2/3", "w-1/3", "w-3/5", "w-1/2", "w-2/5"];
const META = ["w-1/3", "w-1/2", "w-2/5", "w-1/4", "w-1/2", "w-1/3", "w-2/5", "w-1/4"];

/**
 * Eight rows in the river row's exact shape, shown only once loading has
 * taken 150ms (DESIGN-DIRECTIONS.md 4.8), so fast loads never flash.
 */
export function RiverSkeleton({ label }: { label: string }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), 150);
    return () => clearTimeout(timer);
  }, []);
  if (!shown) return null;
  return (
    <div role="status" aria-label={label}>
      {TITLE.slice(0, ROWS).map((title, i) => (
        <div key={title + META[i] + String(i)} data-skeleton-row aria-hidden className="river-row">
          <span className="river-unread" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="flex h-5 items-center">
              <span className={`river-bar h-3 ${title}`} />
            </span>
            <span className="flex h-4 items-center">
              <span className={`river-bar h-2.5 ${META[i]}`} />
            </span>
          </div>
          <span className="river-bar h-3 w-6 self-start" />
        </div>
      ))}
    </div>
  );
}
