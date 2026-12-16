import { FeedDot } from "@/components/feed/feed-dot";
import type { ExplainerFile } from "@/lib/landing/explainer";

/**
 * The explainer's still frame. The Rive file's posters once they exist;
 * until then the same three moments drawn in the product's own parts:
 * an address, a feed's schedule, posts arriving in the river.
 */
export function ExplainerPoster({ file }: { file: ExplainerFile | null }) {
  if (file?.posters) {
    return (
      <picture className="lp-explainer-poster">
        <source media="(max-width: 767px)" srcSet={file.posters.phone} width={900} height={1200} />
        <img src={file.posters.desktop} alt="" width={1600} height={900} />
      </picture>
    );
  }
  return (
    <div className="lp-explainer-poster lp-scene" aria-hidden>
      <div className="lp-scene-step">
        <span className="lp-scene-num">1</span>
        <div className="lp-scene-field">
          <span className="text-text-1 truncate font-mono">slowweb.example</span>
          <span className="lp-scene-caret" />
        </div>
        <p className="lp-scene-note">
          <svg viewBox="0 0 16 16" aria-hidden className="text-success size-4">
            <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          Found its Atom feed
        </p>
      </div>
      <div className="lp-scene-step">
        <span className="lp-scene-num">2</span>
        <div className="lp-scene-track">
          <span className="lp-scene-tick" style={{ insetInlineStart: "0%" }} />
          <span className="lp-scene-tick" style={{ insetInlineStart: "100%" }} />
          <span className="lp-scene-knob" />
        </div>
        <div className="lp-scene-scale">
          <span>15m</span>
          <span>24h</span>
        </div>
        <p className="lp-scene-note font-mono">Next check in 40m</p>
      </div>
      <div className="lp-scene-step">
        <span className="lp-scene-num">3</span>
        <span className="lp-scene-pill">
          <FeedDot color="amber" />
          <FeedDot color="teal" />
          <span className="ml-1">2 new posts</span>
        </span>
        <div className="lp-scene-rows">
          <span
            className="lp-scene-row"
            style={{ "--river-feed": "var(--feed-amber-dot)" } as React.CSSProperties}
          >
            <span className="text-text-1 truncate font-medium">
              Why I still write my blog by hand
            </span>
            <span className="text-text-3 flex items-center gap-1.5 text-xs">
              <FeedDot color="amber" />
              Slow Web
            </span>
          </span>
          <span
            className="lp-scene-row"
            style={{ "--river-feed": "var(--feed-teal-dot)" } as React.CSSProperties}
          >
            <span className="text-text-1 truncate font-medium">
              A week of notebooks, scanned and sorted
            </span>
            <span className="text-text-3 flex items-center gap-1.5 text-xs">
              <FeedDot color="teal" />
              Field Notes
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
