import type { FeedColor } from "@repo/api-types/feed-colors";

// Literal class names, so Tailwind generates each one.
const DOT: Record<FeedColor, string> = {
  red: "bg-feed-red-dot",
  orange: "bg-feed-orange-dot",
  amber: "bg-feed-amber-dot",
  lime: "bg-feed-lime-dot",
  green: "bg-feed-green-dot",
  teal: "bg-feed-teal-dot",
  cyan: "bg-feed-cyan-dot",
  blue: "bg-feed-blue-dot",
  violet: "bg-feed-violet-dot",
  pink: "bg-feed-pink-dot",
};

/**
 * A feed's colour, as an 8px dot in a 16px glyph slot. Always placed beside
 * the feed's name: the colour is never the only cue, so it's hidden from
 * screen readers.
 */
export function FeedDot({ color }: { color: string }) {
  const bg = DOT[color as FeedColor] ?? "bg-text-4";
  return (
    <span aria-hidden className="grid size-4 shrink-0 place-items-center">
      <span data-feed-color={color} className={`size-2 rounded-full ${bg}`} />
    </span>
  );
}
