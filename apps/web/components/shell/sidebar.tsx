import { SearchBox } from "@/components/search/search-box";
import { NavLink } from "./nav-link";
import { SettingsIcon } from "./settings-icon";
import { SubscriptionList } from "./subscription-list";
import { UnreadCount } from "./unread-count";
import { AllIcon, SavedIcon, UnreadIcon } from "./view-icons";
import "./shell.css";

/**
 * The persistent sidebar. A Server Component rendered once by the app
 * layout; only its small client leaves (links, counts, the list) ever update.
 * Hidden under 768px until the phone drawer arrives (ticket #12).
 */
export function Sidebar() {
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
      <div className="border-line-1 shrink-0 border-t p-2">
        <NavLink href="/settings">
          <SettingsIcon />
          <span className="min-w-0 flex-1 truncate">Settings</span>
        </NavLink>
      </div>
    </aside>
  );
}
