/** The BlogRSS mark: three feed dots on a line, the river in miniature. */
export function Mark() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className="size-5 shrink-0">
      <path
        d="M3 15.5h14"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.35"
      />
      <circle cx="5" cy="10" r="2.5" className="fill-feed-teal-dot" />
      <circle cx="10" cy="7" r="2.5" className="fill-feed-amber-dot" />
      <circle cx="15" cy="10" r="2.5" className="fill-feed-pink-dot" />
    </svg>
  );
}
