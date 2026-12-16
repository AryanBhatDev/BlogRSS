import { cookies } from "next/headers";
import { SearchBox } from "@/components/search/search-box";
import { SearchLink } from "@/components/search/search-link";
import { OPEN_FOLDERS_COOKIE, parseOpenFolders } from "@/lib/open-folders";
import { getPreferences } from "@/lib/preferences-server";
import { CloseMenuButton } from "./drawer-buttons";
import { NavLink } from "./nav-link";
import { RailToggle, RailTooltip } from "./rail";
import { SettingsIcon } from "./settings-icon";
import { SubscriptionList } from "./subscription-list";
import { UnreadCount } from "./unread-count";
import { AllIcon, SavedIcon, UnreadIcon } from "./view-icons";

/**
 * What's in the persistent sidebar, which is also the phone's drawer. A Server
 * Component rendered once by the app layout; only its small client leaves
 * (links, counts, the list) ever update. ShellFrame is the box around it.
 */
export async function Sidebar() {
  const { sidebar } = await getPreferences();
  const openFolders = parseOpenFolders((await cookies()).get(OPEN_FOLDERS_COOKIE)?.value);
  return (
    <>
      <div className="h-header flex shrink-0 items-center justify-between px-2">
        <span className="rail-gone text-md text-text-1 min-w-0 truncate pl-2 font-semibold">
          BlogRSS
        </span>
        <RailToggle initial={sidebar} />
        <CloseMenuButton />
      </div>
      <div className="shell-search shrink-0 px-2 pb-3">
        <div className="rail-gone">
          <SearchBox />
        </div>
        <SearchLink inRail />
      </div>
      <nav
        aria-label="Feeds"
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 pb-4"
      >
        <RailTooltip label="All">
          <NavLink href="/">
            <AllIcon />
            <span className="rail-fade min-w-0 flex-1 truncate">All</span>
          </NavLink>
        </RailTooltip>
        <RailTooltip label="Unread">
          <NavLink href="/unread" className="mt-0.5">
            <UnreadIcon />
            <span className="rail-fade min-w-0 flex-1 truncate">Unread</span>
            <UnreadCount subscriptionId="all" />
          </NavLink>
        </RailTooltip>
        <RailTooltip label="Saved">
          <NavLink href="/saved" className="mt-0.5">
            <SavedIcon />
            <span className="rail-fade min-w-0 flex-1 truncate">Saved</span>
          </NavLink>
        </RailTooltip>
        <SubscriptionList openFolders={openFolders} />
      </nav>
      <div className="border-line-1 shrink-0 border-t p-2">
        <RailTooltip label="Settings">
          <NavLink href="/settings">
            <SettingsIcon />
            <span className="rail-fade min-w-0 flex-1 truncate">Settings</span>
          </NavLink>
        </RailTooltip>
      </div>
    </>
  );
}
