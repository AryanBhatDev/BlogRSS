/** Stacked lines: every post, one list. */
export function AllIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="text-text-3 size-4 shrink-0" fill="none">
      <path
        d="M2.5 4h11M2.5 8h11M2.5 12h7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A filled dot, like an unread row's. */
export function UnreadIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="text-text-3 size-4 shrink-0" fill="none">
      <circle cx="8" cy="8" r="5.25" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8" cy="8" r="2.5" fill="currentColor" />
    </svg>
  );
}

/** A bookmark, like a saved row's. */
export function SavedIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="text-text-3 size-4 shrink-0" fill="none">
      <path
        d="M4.5 2.75h7v10.5L8 10.75l-3.5 2.5z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A folder. */
export function FolderIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="text-text-3 size-4 shrink-0" fill="none">
      <path
        d="M2.5 12.25v-8.5h3.75l1.5 1.75h5.75v6.75z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A list with a dot by each row: the blogs the reader follows. */
export function SubscriptionsIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="text-text-3 size-4 shrink-0" fill="none">
      <path
        d="M3 4h.01M3 8h.01M3 12h.01M6.5 4h7M6.5 8h7M6.5 12h7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
