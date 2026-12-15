import type { Folder, Post, Subscription, User } from "@repo/api-types";
import { cookies } from "next/headers";

const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:8080";

/**
 * GETs an API path with the page request's cookies. Null when the access
 * token is missing or no longer valid.
 */
async function serverGet<T>(path: string): Promise<T | null> {
  const res = await fetch(`${apiOrigin}/api/v1${path}`, {
    headers: { cookie: (await cookies()).toString() },
    cache: "no-store",
  });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`GET ${path} answered ${res.status}`);
  return res.json();
}

/** The signed-in reader, or null when the session isn't valid. */
export function getSignedInUser(): Promise<User | null> {
  return serverGet<User>("/me");
}

/** The reader's subscriptions, or null when the session isn't valid. */
export function getSubscriptions(): Promise<Subscription[] | null> {
  return serverGet<Subscription[]>("/subscriptions");
}

/** The reader's folders, or null when the session isn't valid. */
export function getFolders(): Promise<Folder[] | null> {
  return serverGet<Folder[]>("/folders");
}

/**
 * One post with its article. "missing" when the reader can't see it (a
 * bad id is a 400, someone else's or a deleted post a 404); null when the
 * session isn't valid.
 */
export async function getPost(id: string): Promise<Post | "missing" | null> {
  const res = await fetch(`${apiOrigin}/api/v1/posts/${encodeURIComponent(id)}`, {
    headers: { cookie: (await cookies()).toString() },
    cache: "no-store",
  });
  if (res.status === 400 || res.status === 404) return "missing";
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`GET /posts/${id} answered ${res.status}`);
  return res.json();
}
