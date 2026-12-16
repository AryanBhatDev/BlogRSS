"use client";

import type { Subscription } from "@repo/api-types";
import type { SubscribeRequest } from "@repo/api-types/requests";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/kit/button";
import { DialogActions } from "@/components/kit/dialog";
import { Field, SelectField } from "@/components/kit/field";
import { api } from "@/lib/api/browser";
import { errorMessage } from "@/lib/api/error-message";
import { setFolderOpen } from "@/lib/open-folders";
import { useFolders } from "@/lib/queries/folders";
import { POSTS_KEY } from "@/lib/queries/posts";
import { SUBSCRIPTIONS_KEY } from "@/lib/queries/subscriptions";
import { feedHref } from "@/lib/views";
import { closeAddBlog } from "./store";

// Most sites answer well within this; past it, say why the reader is waiting.
const SLOW_AFTER_MS = 4000;

export function AddBlogForm() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const folders = useFolders((all) => all) ?? [];
  const address = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Closing the dialog gives up on the blog being added.
  useEffect(() => () => request.current?.abort(), []);

  function fail(message: string) {
    setPending(false);
    setError(message);
    address.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const url = String(form.get("url") ?? "").trim();
    if (!url) return fail("Enter a website or feed address");

    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError(null);
    try {
      const added = await api.post<Subscription>(
        "/subscriptions",
        {
          url,
          title: String(form.get("title") ?? ""),
          folderId: String(form.get("folderId") ?? "") || undefined,
        } satisfies SubscribeRequest,
        controller.signal,
      );
      // A collapsed folder would hide the blog the reader just added.
      if (added.folderId) setFolderOpen(added.folderId, true);
      const known = queryClient.getQueryData<Subscription[]>(SUBSCRIPTIONS_KEY);
      if (known?.some((s) => s.id === added.id)) {
        // Already followed: nothing new would appear here, so go to it.
        router.push(feedHref(added.feed.id));
      } else {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_KEY }),
          queryClient.invalidateQueries({ queryKey: POSTS_KEY }),
        ]);
      }
      if (!controller.signal.aborted) closeAddBlog();
    } catch (e) {
      if (controller.signal.aborted) return;
      fail(errorMessage(e));
    }
  }

  return (
    <form noValidate onSubmit={submit} className="mt-4 flex flex-col gap-4">
      <Field
        ref={address}
        size="md"
        label="Website or feed address"
        name="url"
        type="text"
        inputMode="url"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="example.com"
        readOnly={pending}
        onChange={() => setError(null)}
        error={error}
        description={pending ? <PendingNote /> : IDLE_NOTE}
      />
      {folders.length > 0 && (
        <SelectField label="Folder" optional name="folderId" defaultValue="">
          <option value="">No folder</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </SelectField>
      )}
      <Field
        size="md"
        label="Title"
        optional
        name="title"
        autoComplete="off"
        placeholder="The blog's own name"
      />
      <DialogActions>
        <Button variant="secondary" onClick={closeAddBlog}>
          Cancel
        </Button>
        <Button type="submit" state={pending ? "pending" : "idle"}>
          Add blog
        </Button>
      </DialogActions>
    </form>
  );
}

const IDLE_NOTE = "For a website, BlogRSS finds the feed for you.";

/** Explains a long wait once it is one. */
function PendingNote() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <span role="status">
      {slow ? "Still waiting for the site. This can take up to 45 seconds." : IDLE_NOTE}
    </span>
  );
}
