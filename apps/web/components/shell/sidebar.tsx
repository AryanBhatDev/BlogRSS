import type { User } from "@repo/api-types";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { SearchBox } from "@/components/search/search-box";
import { NavLink } from "./nav-link";
import { SubscriptionList } from "./subscription-list";
import { UnreadCount } from "./unread-count";
import "./shell.css";

/**
 * The persistent sidebar. A Server Component rendered once by the app
 * layout; only its small client leaves (links, counts, the list) ever update.
 * Hidden under 768px until the phone drawer arrives (ticket #12).
 */
export function Sidebar({ user }: { user: User }) {
  return (
    <aside className="w-sidebar hidden shrink-0 flex-col md:flex">
      <div className="h-header flex shrink-0 items-center px-4">
        <span className="text-md text-text-1 font-semibold">BlogRSS</span>
      </div>
      <div className="shrink-0 px-2 pb-3">
        <SearchBox />
      </div>
      <nav aria-label="Feeds" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-4">
        <NavLink href="/">
          <AllIcon />
          <span className="min-w-0 flex-1 truncate">All</span>
          <UnreadCount subscriptionId="all" />
        </NavLink>
        <NavLink href="/unread" className="mt-0.5">
          <UnreadIcon />
          <span className="min-w-0 flex-1 truncate">Unread</span>
          <UnreadCount subscriptionId="all" />
        </NavLink>
        <NavLink href="/saved" className="mt-0.5">
          <SavedIcon />
          <span className="min-w-0 flex-1 truncate">Saved</span>
        </NavLink>
        <SubscriptionList />
      </nav>
      <div className="border-line-1 flex h-14 shrink-0 items-center gap-2 border-t px-4">
        <span dir="auto" className="text-text-2 min-w-0 flex-1 truncate">
          {user.name}
        </span>
        <SignOutButton />
      </div>
    </aside>
  );
}

/** Stacked lines: every post, one list. */
function AllIcon() {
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
function UnreadIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="text-text-3 size-4 shrink-0" fill="none">
      <circle cx="8" cy="8" r="5.25" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8" cy="8" r="2.5" fill="currentColor" />
    </svg>
  );
}

/** A bookmark, like a saved row's. */
function SavedIcon() {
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
