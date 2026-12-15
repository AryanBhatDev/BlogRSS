import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AddBlog } from "@/components/add-blog/add-blog";
import { CommandPalette } from "@/components/palette/command-palette";
import { Providers } from "@/components/providers";
import { SearchLink } from "@/components/search/search-link";
import { Breadcrumb } from "@/components/shell/breadcrumb";
import { CurrentPathProvider } from "@/components/shell/current-path";
import { SettingsIcon } from "@/components/shell/settings-icon";
import { Sidebar } from "@/components/shell/sidebar";
import { MarkAllRead } from "@/components/views/mark-all-read";
import { getFolders, getSignedInUser, getSubscriptions } from "@/lib/api/server";
import { PATH_HEADER } from "@/lib/path-header";
import { FOLDERS_KEY } from "@/lib/queries/folders";
import { getQueryClient } from "@/lib/queries/query-client";
import { SUBSCRIPTIONS_KEY } from "@/lib/queries/subscriptions";

/**
 * The persistent shell around every signed-in page (DESIGN-DIRECTIONS.md
 * 4.9 and 10). It renders once: navigating swaps only {children}, the
 * content panel's page.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const [user, subscriptions, folders] = await Promise.all([
    getSignedInUser(),
    getSubscriptions(),
    getFolders(),
  ]);
  // The access cookie is there but the API turned it down: renew, then back.
  if (!user || !subscriptions || !folders) {
    const here = (await headers()).get(PATH_HEADER) ?? "/";
    redirect(`/renew?next=${encodeURIComponent(here)}`);
  }

  const queryClient = getQueryClient();
  queryClient.setQueryData(SUBSCRIPTIONS_KEY, subscriptions);
  queryClient.setQueryData(FOLDERS_KEY, folders);

  return (
    <Providers>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <CurrentPathProvider>
          <div className="flex h-dvh overflow-hidden">
            <Sidebar />
            <div className="bg-bg-1 border-line-1 md:my-panel-inset md:mr-panel-inset flex min-w-0 flex-1 flex-col overflow-hidden md:rounded-lg md:border">
              <header className="h-header border-line-1 relative flex shrink-0 items-center justify-between gap-4 border-b px-4 md:px-6">
                <Breadcrumb />
                <div className="flex shrink-0 items-center gap-2 lg:min-w-0 lg:shrink">
                  <MarkAllRead />
                  <AddBlog />
                  {/* Phones have no sidebar until the drawer (#12). */}
                  <SearchLink />
                  <Link
                    href="/settings"
                    aria-label="Settings"
                    className="size-control grid place-items-center rounded-md md:hidden"
                  >
                    <SettingsIcon />
                  </Link>
                </div>
              </header>
              <main className="scrollbar-stable min-h-0 flex-1 overflow-y-auto">{children}</main>
            </div>
          </div>
          <CommandPalette />
        </CurrentPathProvider>
      </HydrationBoundary>
    </Providers>
  );
}
