"use client";

import type { FeedColor } from "@repo/api-types/feed-colors";
import { type ReactNode, useRef } from "react";
import { FeedDot } from "@/components/feed/feed-dot";
import { SearchIcon } from "@/components/search/search-icon";
import { FolderIcon } from "@/components/shell/view-icons";
import { useLoopPlaying, useRestingStepper } from "./use-loop";

/**
 * One bento cell: a working fragment of the product on a 2.5 to 4 s loop
 * that stops off screen, rests on its last step under reduced motion or
 * "Pause animations", and has a
 * two-tone title at the bottom left.
 */
function Cell({
  title,
  rest,
  steps,
  children,
}: {
  title: string;
  rest: string;
  steps: readonly number[];
  children: (step: number) => ReactNode;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const { playing, still } = useLoopPlaying(ref);
  const shown = useRestingStepper(steps, playing, still, steps.length - 1);
  return (
    <li ref={ref} className="lp-cell">
      <div className="lp-cell-stage" inert data-step={shown} data-playing={playing || undefined}>
        {children(shown)}
      </div>
      <h3 className="lp-cell-title">
        {title} <span className="text-text-3">{rest}</span>
      </h3>
    </li>
  );
}

const COLOURS: FeedColor[] = ["teal", "amber", "pink", "blue", "green"];

function ColourFragment({ step }: { step: number }) {
  const colour = COLOURS[step % COLOURS.length] as FeedColor;
  return (
    <div className="lp-frag">
      <div className="lp-frag-row">
        <FeedDot color={colour} />
        <span className="text-text-1 min-w-0 flex-1 truncate">Tide Tables</span>
        <span className="text-text-3 text-xs tabular-nums">3</span>
      </div>
      <div className="lp-swatches" role="presentation">
        {COLOURS.map((c) => (
          <span key={c} className="lp-swatch" data-on={c === colour || undefined}>
            <FeedDot color={c} />
          </span>
        ))}
      </div>
    </div>
  );
}

const UNREAD_ROWS = [
  "Spring tides and the long walk out",
  "Pencils ranked by how well they travel",
  "A desk that folds into the wall",
];

function UnreadFragment({ step }: { step: number }) {
  // Posts read so far: 2, 3, then all new again, then 1, where it rests (and
  // what reduced motion shows), so the still has both kinds of row.
  const read = (step + 2) % (UNREAD_ROWS.length + 1);
  return (
    <ul className="lp-frag">
      {UNREAD_ROWS.map((title, i) => {
        const unread = i >= read;
        return (
          <li key={title} className="lp-frag-row" data-unread={unread || undefined}>
            <span className="lp-frag-unread" />
            <span className="lp-frag-title min-w-0 flex-1 truncate">{title}</span>
          </li>
        );
      })}
    </ul>
  );
}

function FolderFragment({ step }: { step: number }) {
  const open = step > 0;
  return (
    <div className="lp-frag">
      <div className="lp-frag-row">
        <svg
          viewBox="0 0 16 16"
          aria-hidden
          className="lp-chevron size-4"
          data-open={open || undefined}
        >
          <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <FolderIcon />
        <span className="text-text-1 min-w-0 flex-1 truncate">Making things</span>
        <span className="text-text-3 text-xs tabular-nums">8</span>
      </div>
      <div className="lp-folder" data-open={open || undefined}>
        {(
          [
            ["Paper Cuts", "green", 1],
            ["Small Dispatches", "pink", 7],
          ] as const
        ).map(([name, colour, count]) => (
          <div key={name} className="lp-frag-row lp-frag-indent">
            <FeedDot color={colour} />
            <span className="text-text-2 min-w-0 flex-1 truncate">{name}</span>
            <span className="text-text-3 text-xs tabular-nums">{count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const QUERY = "tides";

function SearchFragment({ step }: { step: number }) {
  const typed = QUERY.slice(0, Math.min(QUERY.length, step + 1));
  const done = typed === QUERY;
  return (
    <div className="lp-frag">
      <div className="lp-search">
        <SearchIcon className="text-text-3 size-4" />
        <span className="text-text-1">{typed}</span>
        <span className="lp-scene-caret" />
      </div>
      <div className="lp-results" data-on={done || undefined}>
        <div className="lp-frag-row">
          <FeedDot color="orange" />
          <span className="text-text-1 min-w-0 flex-1 truncate">
            Spring <mark className="lp-mark">tides</mark> and the long walk out
          </span>
        </div>
        <div className="lp-frag-row">
          <FeedDot color="teal" />
          <span className="text-text-1 min-w-0 flex-1 truncate">
            Reading the <mark className="lp-mark">tides</mark> from a notebook
          </span>
        </div>
      </div>
    </div>
  );
}

const PALETTES = ["tide", "graphite", "paper", "moss", "dusk"] as const;

function PaletteFragment({ step }: { step: number }) {
  const palette = PALETTES[step % PALETTES.length];
  return (
    <div className="lp-frag lp-palette" data-palette={palette}>
      <div className="lp-palette-window">
        <span className="lp-palette-side">
          <span className="lp-palette-line" />
          <span className="lp-palette-line" data-short />
        </span>
        <span className="lp-palette-main">
          <span className="text-text-1 truncate text-xs font-medium">
            Spring tides and the long walk out
          </span>
          <span className="text-text-3 flex items-center gap-1.5 text-xs">
            <FeedDot color="orange" />
            Tide Tables
          </span>
        </span>
      </div>
      <p className="text-text-3 font-mono text-xs capitalize">{palette}</p>
    </div>
  );
}

const IMPORTED = [
  ["Harbour Notes", "teal"],
  ["Slow Systems", "amber"],
  ["Plain Type", "blue"],
] as const;

function OpmlFragment({ step }: { step: number }) {
  return (
    <div className="lp-frag">
      <div className="lp-file">
        <svg viewBox="0 0 16 16" aria-hidden className="text-text-3 size-4 shrink-0">
          <path
            d="M4 1.5h5l3 3v10H4z M9 1.5v3h3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>
        <span className="text-text-1 min-w-0 truncate font-mono text-xs">subscriptions.opml</span>
      </div>
      <ul>
        {IMPORTED.map(([name, colour], i) => (
          <li key={name} className="lp-frag-row lp-import" data-on={i < step || undefined}>
            <FeedDot color={colour} />
            <span className="text-text-2 min-w-0 flex-1 truncate">{name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Bento() {
  return (
    <ul className="lp-bento">
      <Cell
        title="A colour for every blog."
        rest="Ten to choose from, beside its name everywhere."
        steps={[700, 700, 700, 700, 700]}
      >
        {(step) => <ColourFragment step={step} />}
      </Cell>
      <Cell
        title="Unread at a glance."
        rest="Weight and a dot, never colour alone."
        steps={[900, 700, 700, 1200]}
      >
        {(step) => <UnreadFragment step={step} />}
      </Cell>
      <Cell title="Folders." rest="Group blogs and read them as one river." steps={[1200, 2000]}>
        {(step) => <FolderFragment step={step} />}
      </Cell>
      <Cell
        title="Search every post."
        rest="Full text, across every blog you follow."
        steps={[400, 200, 200, 200, 1800]}
      >
        {(step) => <SearchFragment step={step} />}
      </Cell>
      <Cell
        title="Five palettes."
        rest="Light or dark, or whatever your system says."
        steps={[700, 700, 700, 700, 700]}
      >
        {(step) => <PaletteFragment step={step} />}
      </Cell>
      <Cell
        title="Bring your list."
        rest="Import OPML from your old reader, export it any time."
        steps={[800, 500, 500, 1600]}
      >
        {(step) => <OpmlFragment step={step} />}
      </Cell>
    </ul>
  );
}
