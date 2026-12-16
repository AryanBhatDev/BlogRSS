/** "Works with": the feed formats BlogRSS reads, not customer logos. */
const FORMATS = [
  { name: "RSS", detail: "0.9x, 1.0 and 2.0", icon: true },
  { name: "Atom", detail: "0.3 and 1.0" },
  { name: "JSON Feed", detail: "1.0 and 1.1" },
  { name: "OPML", detail: "Import and export" },
];

export function Formats() {
  return (
    <section className="lp-formats" aria-labelledby="formats-title">
      <div className="lp-wrap lp-formats-row">
        <h2 id="formats-title" className="lp-eyebrow">
          Works with
        </h2>
        <ul className="lp-formats-list">
          {FORMATS.map((f) => (
            <li key={f.name} className="lp-format">
              <span className="lp-format-name">
                {f.icon && <RssGlyph />}
                {f.name}
              </span>
              <span className="lp-format-detail">{f.detail}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** The standard feed icon. Monochrome at rest, its own orange on hover. */
function RssGlyph() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="lp-rss size-4">
      <rect width="16" height="16" rx="3" className="lp-rss-tile" />
      <circle cx="4.6" cy="11.4" r="1.5" className="lp-rss-ink" />
      <path
        d="M3.1 7.3a5.6 5.6 0 0 1 5.6 5.6M3.1 3.8a9.1 9.1 0 0 1 9.1 9.1"
        className="lp-rss-arc"
      />
    </svg>
  );
}
