import type { User } from "@repo/api-types";
import { cookies } from "next/headers";

const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:8080";

/**
 * The signed-in reader, asked of the API with the page request's cookies.
 * Null when the access token is missing or no longer valid.
 */
export async function getSignedInUser(): Promise<User | null> {
  const res = await fetch(`${apiOrigin}/api/v1/me`, {
    headers: { cookie: (await cookies()).toString() },
    cache: "no-store",
  });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`GET /me answered ${res.status}`);
  return res.json();
}
