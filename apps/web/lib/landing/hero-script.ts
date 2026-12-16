import type { FeedColor } from "@repo/api-types/feed-colors";

/**
 * The landing page hero's scripted loop: the real river, fed fixture posts
 * instead of the API. Pure, so the hero only has to step through it.
 */

export type DemoFeed = { id: string; title: string; color: FeedColor; olderUnread: number };

export const DEMO_FEEDS: DemoFeed[] = [
  { id: "field-notes", title: "Harbour Notes", color: "teal", olderUnread: 4 },
  { id: "slow-web", title: "Slow Systems", color: "amber", olderUnread: 2 },
  { id: "json-digest", title: "Plain Type", color: "blue", olderUnread: 0 },
  { id: "small-rooms", title: "Small Dispatches", color: "pink", olderUnread: 7 },
  { id: "paper-cuts", title: "Paper Cuts", color: "green", olderUnread: 1 },
  { id: "tide-tables", title: "Tide Tables", color: "orange", olderUnread: 3 },
];

export type DemoRow = {
  id: string;
  feedId: string;
  title: string;
  author: string;
  summary: string;
  time: string;
  read: boolean;
};

const at = "2026-12-01T09:00:00Z";

// Newest first, as the river shows them.
const ARRIVING: DemoRow[] = [
  {
    id: "n1",
    feedId: "json-digest",
    title: "Feeds that tell you when to come back",
    author: "Ines Okafor",
    summary: "TTL, Retry-After and the polite way to poll",
    time: "now",
    read: false,
  },
  {
    id: "n2",
    feedId: "field-notes",
    title: "A week of notebooks, scanned and sorted",
    author: "Mara Lind",
    summary: "What survived the move to paper",
    time: "now",
    read: false,
  },
  {
    id: "n3",
    feedId: "small-rooms",
    title: "Building a reading nook under the stairs",
    author: "Theo Brandt",
    summary: "Forty centimetres, one lamp, no excuses",
    time: "1m",
    read: false,
  },
];

const RESTING: DemoRow[] = [
  {
    id: "r1",
    feedId: "slow-web",
    title: "Why I still write my blog by hand",
    author: "Ada Quist",
    summary: "Plain HTML, one stylesheet and a feed",
    time: "12m",
    read: false,
  },
  {
    id: "r2",
    feedId: "tide-tables",
    title: "Spring tides and the long walk out",
    author: "Joss Mercer",
    summary: "Notes from the estuary at low water",
    time: "38m",
    read: false,
  },
  {
    id: "r3",
    feedId: "paper-cuts",
    title: "Letterpress on a kitchen table",
    author: "Ruth Amari",
    summary: "The second-hand press arrived in pieces",
    time: "1h",
    read: true,
  },
  {
    id: "r4",
    feedId: "field-notes",
    title: "Pencils ranked by how well they travel",
    author: "Mara Lind",
    summary: "Short ones win, mostly",
    time: "2h",
    read: false,
  },
  {
    id: "r5",
    feedId: "small-rooms",
    title: "A desk that folds into the wall",
    author: "Theo Brandt",
    summary: "Hinges, a French cleat and patience",
    time: "4h",
    read: true,
  },
  {
    id: "r6",
    feedId: "json-digest",
    title: "Atom, RSS and JSON Feed side by side",
    author: "Ines Okafor",
    summary: "The same post, three ways",
    time: "6h",
    read: true,
  },
  {
    id: "r7",
    feedId: "slow-web",
    title: "The case for a reading list with no algorithm",
    author: "Ada Quist",
    summary: "Newest first is a choice too",
    time: "9h",
    read: true,
  },
];

export const DEMO_STEPS = [
  { name: "rest", ms: 1600 },
  { name: "pill", ms: 2400 },
  { name: "press", ms: 240 },
  { name: "arrived", ms: 3000 },
  { name: "read", ms: 1600 },
  { name: "fade", ms: 520 },
] as const;

export type DemoStepName = (typeof DEMO_STEPS)[number]["name"];

const stepIndex = (name: DemoStepName) => DEMO_STEPS.findIndex((s) => s.name === name);

/** Where the loop rests under reduced motion, and what it says without motion. */
export const FINISHED_STEP = stepIndex("read");

export const nextStep = (step: number) => (step + 1) % DEMO_STEPS.length;

const feedOf = (id: string) => DEMO_FEEDS.find((f) => f.id === id) as DemoFeed;

export type DemoView = {
  name: DemoStepName;
  ids: string[];
  rows: (DemoRow & { readAt: string | null })[];
  pill: { label: string; colors: FeedColor[] } | null;
  counts: Record<string, number>;
  total: number;
};

export function demoView(step: number): DemoView {
  const name = DEMO_STEPS[step]?.name ?? "rest";
  const arrived = step >= stepIndex("arrived");
  const waiting = step === stepIndex("pill") || step === stepIndex("press");
  // The newest arrival is opened (and read) in the last beat.
  const readFirst = step >= stepIndex("read");
  const list = arrived ? [...ARRIVING, ...RESTING] : RESTING;
  const rows = list.map((row) => {
    const read = row.read || (readFirst && row.id === ARRIVING[0]?.id);
    return { ...row, read, readAt: read ? at : null };
  });
  const counts = Object.fromEntries(
    DEMO_FEEDS.map((feed) => [
      feed.id,
      feed.olderUnread + rows.filter((r) => r.feedId === feed.id && !r.read).length,
    ]),
  );
  return {
    name,
    ids: rows.map((r) => r.id),
    rows,
    pill: waiting
      ? {
          label: `${ARRIVING.length} new posts`,
          colors: ARRIVING.map((r) => feedOf(r.feedId).color),
        }
      : null,
    counts,
    total: Object.values(counts).reduce((a, b) => a + b, 0),
  };
}

export { feedOf as demoFeed };
