import type { Folder, Subscription, User } from "@repo/api-types";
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
