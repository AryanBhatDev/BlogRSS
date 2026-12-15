import type { FeedColor } from "@repo/api-types/feed-colors";

// Literal class names, so Tailwind generates each one.
const CHIP: Record<FeedColor, string> = {
  red: "bg-feed-red-tint text-feed-red-ink",
  orange: "bg-feed-orange-tint text-feed-orange-ink",
  amber: "bg-feed-amber-tint text-feed-amber-ink",
  lime: "bg-feed-lime-tint text-feed-lime-ink",
  green: "bg-feed-green-tint text-feed-green-ink",
  teal: "bg-feed-teal-tint text-feed-teal-ink",
  cyan: "bg-feed-cyan-tint text-feed-cyan-ink",
  blue: "bg-feed-blue-tint text-feed-blue-ink",
  violet: "bg-feed-violet-tint text-feed-violet-ink",
  pink: "bg-feed-pink-tint text-feed-pink-ink",
};

/**
 * A feed's name on its colour's tint (direction.md, reading view). The name
 * carries the meaning; the tint only echoes the feed's dot elsewhere. A feed
 * the reader no longer follows gets the neutral well.
 */
export function FeedChip({ color, title }: { color: string; title: string }) {
  const tone = CHIP[color as FeedColor] ?? "bg-bg-well text-text-2";
  return (
    <span
      dir="auto"
      data-feed-color={color}
      className={`inline-block max-w-full truncate rounded-sm px-1.5 py-0.5 align-top text-xs font-medium ${tone}`}
    >
      {title}
    </span>
  );
}
