"use client";

import { useRef } from "react";
import { usePost } from "@/lib/queries/post";
import { prepareArticle } from "@/lib/reading/article-html";
import { usePictureSizes } from "./use-picture-sizes";

/** The article: the full text once loaded, else what the feed sent. */
export function ArticleBody({ id, bodyId }: { id: string; bodyId: string }) {
  const html = usePost(id, (p) => prepareArticle(p.fullContent ?? p.content));
  const ref = useRef<HTMLDivElement>(null);
  usePictureSizes(ref, html);
  return (
    <div
      ref={ref}
      id={bodyId}
      data-article-body
      dir="auto"
      // Focusable by script only: focus lands here when the full article loads.
      tabIndex={-1}
      className="article mt-10 outline-none sm:mt-8"
      // The API sanitises every post's HTML before storing it (internal/feed/sanitize.go).
      // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitised by the API.
      dangerouslySetInnerHTML={{ __html: html ?? "" }}
    />
  );
}
