"use client";

import type { FeedColor } from "@repo/api-types/feed-colors";
import { useId, useRef, useState } from "react";
import { FeedChip } from "@/components/feed/feed-chip";
import { FeedDot } from "@/components/feed/feed-dot";
import { Segmented } from "@/components/kit/segmented";
import "@/components/kit/article.css";
import { useLoopPlaying, useStepper } from "./use-loop";

type Sample = {
  id: string;
  feed: string;
  color: FeedColor;
  title: string;
  author: string;
  body: string[];
};

const SAMPLES: Sample[] = [
  {
    id: "tides",
    feed: "Tide Tables",
    color: "orange",
    title: "Spring tides and the long walk out",
    author: "Joss Mercer",
    body: [
      "Twice a month the sea goes further out than you'd believe. The flats open up for an hour, ribbed and shining, and the walk to the old channel marker becomes possible.",
      "I go with a notebook and a watch. The notebook is for the birds; the watch is for the walk back, which always starts sooner than it feels like it should.",
    ],
  },
  {
    id: "hand",
    feed: "Slow Systems",
    color: "amber",
    title: "Why I still write my blog by hand",
    author: "Ada Quist",
    body: [
      "Every post here starts as a plain HTML file. There is one stylesheet, a feed, and nothing that needs updating on a Tuesday night.",
      "People who read it mostly read it in a feed reader anyway, which is the nicest thing a reader can do for a writer: show up when there's something new.",
    ],
  },
  {
    id: "nook",
    feed: "Small Dispatches",
    color: "pink",
    title: "Building a reading nook under the stairs",
    author: "Theo Brandt",
    body: [
      "Forty centimetres is enough, it turns out, if the cushion is good and the lamp is close. The hard part was the shelf, which had to clear the third step.",
      "It took two weekends. The first went on deciding not to add a second lamp.",
    ],
  },
];

const SIZES = [
  { value: "sm", label: "16" },
  { value: "md", label: "18" },
  { value: "lg", label: "20" },
] as const;

const FONTS = [
  { value: "sans", label: "Sans" },
  { value: "serif", label: "Serif" },
] as const;

/**
 * "Read any post" (the Stripe docs split): posts on the left, the reading
 * view on the right. It moves through the posts by itself until the
 * visitor chooses one or changes the type, then it's theirs.
 */
export function ReadingSplit() {
  const ref = useRef<HTMLDivElement>(null);
  const [touched, setTouched] = useState(false);
  const { playing } = useLoopPlaying(ref, { paused: touched });
  const [auto] = useStepper([4000, 4000, 4000], playing);
  const [chosen, setChosen] = useState<string | null>(null);
  const [size, setSize] = useState<(typeof SIZES)[number]["value"]>("md");
  const [font, setFont] = useState<(typeof FONTS)[number]["value"]>("sans");
  const sizeLabel = useId();
  const fontLabel = useId();
  const current =
    SAMPLES.find((s) => s.id === chosen) ?? SAMPLES[auto % SAMPLES.length] ?? SAMPLES[0];
  const take = () => setTouched(true);

  return (
    <div ref={ref} className="lp-split">
      <ul className="lp-split-list" aria-label="Sample posts">
        {SAMPLES.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              className="lp-split-item"
              aria-pressed={s.id === current?.id}
              onClick={() => {
                take();
                setChosen(s.id);
              }}
            >
              <span className="text-text-1 block truncate font-medium">{s.title}</span>
              <span className="text-text-3 flex items-center gap-1.5 text-xs">
                <FeedDot color={s.color} />
                {s.feed}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="lp-split-view">
        <div className="lp-split-tools">
          <div className="lp-split-tool">
            <span id={sizeLabel} className="text-text-3 text-xs">
              Text size
            </span>
            <Segmented
              labelledBy={sizeLabel}
              value={size}
              options={SIZES}
              onChange={(v) => {
                take();
                setSize(v);
              }}
            />
          </div>
          <div className="lp-split-tool">
            <span id={fontLabel} className="text-text-3 text-xs">
              Font
            </span>
            <Segmented
              labelledBy={fontLabel}
              value={font}
              options={FONTS}
              onChange={(v) => {
                take();
                setFont(v);
              }}
            />
          </div>
        </div>
        {current && (
          <article
            key={current.id}
            className="lp-split-article"
            data-article-size={size}
            data-article-font={font}
          >
            <h3 className="text-text-1 text-title font-semibold">{current.title}</h3>
            <p className="text-text-3 mt-2 flex items-center gap-2 text-xs">
              <FeedChip title={current.feed} color={current.color} />
              {current.author}
            </p>
            <div className="article lp-split-body">
              {current.body.map((p) => (
                <p key={p.slice(0, 16)}>{p}</p>
              ))}
            </div>
          </article>
        )}
      </div>
    </div>
  );
}
