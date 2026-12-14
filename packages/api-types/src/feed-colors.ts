// The palette a subscription's colour comes from. Must match feedColors in
// apps/api/colors.go; a Go test (TestFeedColorsMatchTypeScript) checks it.
export const FEED_COLORS = [
  "red",
  "orange",
  "amber",
  "lime",
  "green",
  "teal",
  "cyan",
  "blue",
  "violet",
  "pink",
] as const;

export type FeedColor = (typeof FEED_COLORS)[number];
