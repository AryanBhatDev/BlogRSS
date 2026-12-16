import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { ReadingView } from "@/components/reading/reading-view";
import { getPost } from "@/lib/api/server";
import { postKey } from "@/lib/queries/post";
import { getQueryClient } from "@/lib/queries/query-client";
import { postHref } from "@/lib/views";

type Props = { params: Promise<{ postId: string }> };

// One fetch per request, shared by the metadata and the page.
const loadPost = cache(async (id: string) => {
  const post = await getPost(id);
  if (post === "missing") notFound();
  // The access token was turned down: renew, then come back here.
  if (!post) redirect(`/renew?next=${encodeURIComponent(postHref(id))}`);
  return post;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await loadPost((await params).postId);
  return { title: `${post.title || "Untitled post"} · BlogRSS` };
}

/** The reading view: one post's article, opened from a river. */
export default async function PostPage({ params }: Props) {
  const { postId } = await params;
  const post = await loadPost(postId);
  // A client of its own, so only this post is sent down.
  const queryClient = getQueryClient();
  queryClient.setQueryData(postKey(post.id), post);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ReadingView id={post.id} />
    </HydrationBoundary>
  );
}
