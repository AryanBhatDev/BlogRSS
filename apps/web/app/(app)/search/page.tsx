import type { Metadata } from "next";
import { SearchView } from "@/components/search/search-view";
import { scopeOf } from "@/lib/views";

interface SearchPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function readSearch(searchParams: SearchPageProps["searchParams"]) {
  const params = await searchParams;
  const first = (name: string) => [params[name]].flat()[0];
  return {
    query: first("q")?.trim() ?? "",
    scope: scopeOf(first("feedId"), first("folderId")),
  };
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const { query } = await readSearch(searchParams);
  return { title: query ? `${query} · Search · BlogRSS` : "Search · BlogRSS" };
}

/** Search results, as a river: every blog's, or one feed's or folder's. */
export default async function SearchPage({ searchParams }: SearchPageProps) {
  return <SearchView {...(await readSearch(searchParams))} />;
}
