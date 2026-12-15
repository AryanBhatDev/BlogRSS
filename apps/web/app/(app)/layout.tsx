import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AddBlog } from "@/components/add-blog/add-blog";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Providers } from "@/components/providers";
import { Breadcrumb } from "@/components/shell/breadcrumb";
import { CurrentPathProvider } from "@/components/shell/current-path";
import { Sidebar } from "@/components/shell/sidebar";
import { getSignedInUser, getSubscriptions } from "@/lib/api/server";
import { PATH_HEADER } from "@/lib/path-header";
import { getQueryClient } from "@/lib/queries/query-client";
import { SUBSCRIPTIONS_KEY } from "@/lib/queries/subscriptions";

/**
 * The persistent shell around every signed-in page (DESIGN-DIRECTIONS.md
 * 4.9 and 10). It renders once: navigating swaps only {children}, the
 * content panel's page.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const [user, subscriptions] = await Promise.all([getSignedInUser(), getSubscriptions()]);
  // The access cookie is there but the API turned it down: renew, then back.
  if (!user || !subscriptions) {
    const here = (await headers()).get(PATH_HEADER) ?? "/";
    redirect(`/renew?next=${encodeURIComponent(here)}`);
  }

  const queryClient = getQueryClient();
  queryClient.setQueryData(SUBSCRIPTIONS_KEY, subscriptions);

  return (
    <Providers>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <CurrentPathProvider>
          <div className="flex h-dvh overflow-hidden">
            <Sidebar user={user} />
            <div className="bg-bg-1 border-line-1 md:my-panel-inset md:mr-panel-inset flex min-w-0 flex-1 flex-col overflow-hidden md:rounded-lg md:border">
              <header className="h-header border-line-1 flex shrink-0 items-center justify-between gap-4 border-b px-4 md:px-6">
                <Breadcrumb />
                <div className="flex shrink-0 items-center gap-2">
                  <AddBlog />
                  <div className="md:hidden">
                    <SignOutButton />
                  </div>
                </div>
              </header>
              <main className="scrollbar-stable min-h-0 flex-1 overflow-y-auto">{children}</main>
            </div>
          </div>
        </CurrentPathProvider>
      </HydrationBoundary>
    </Providers>
  );
}
