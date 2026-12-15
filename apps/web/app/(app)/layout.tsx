import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AddBlog } from "@/components/add-blog/add-blog";
import { CommandPalette } from "@/components/palette/command-palette";
import { Providers } from "@/components/providers";
import { SearchLink } from "@/components/search/search-link";
import { Breadcrumb } from "@/components/shell/breadcrumb";
import { CurrentPathProvider } from "@/components/shell/current-path";
import { OpenMenuButton } from "@/components/shell/drawer-buttons";
import { ShellFrame } from "@/components/shell/shell-frame";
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
          <ShellFrame sidebar={<Sidebar />}>
            <header className="h-header border-line-1 relative flex shrink-0 items-center justify-between gap-4 border-b px-4 md:px-6">
              <div className="mr-auto flex min-w-0 items-center gap-2 pointer-coarse:max-md:gap-5">
                <OpenMenuButton />
                <Breadcrumb />
              </div>
              <div className="flex shrink-0 items-center gap-2 lg:min-w-0 lg:shrink pointer-coarse:gap-3">
                <MarkAllRead />
                <AddBlog />
                <SearchLink />
              </div>
              {/* As wide as the scrollbar below, so both right edges line up. Phones'
                  scrollbars take no room, and a narrow header has none to spare. */}
              <div
                aria-hidden
                className="scrollbar-stable -ml-4 h-0 shrink-0 overflow-hidden max-md:hidden"
              />
            </header>
            <main className="scrollbar-stable min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {children}
            </main>
          </ShellFrame>
          <CommandPalette />
        </CurrentPathProvider>
      </HydrationBoundary>
    </Providers>
  );
}
