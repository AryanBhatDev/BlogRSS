"use server";

import { cookies } from "next/headers";
import { ACCESS_COOKIE, CSRF_COOKIE, REFRESH_COOKIE } from "@/lib/cookies";

/**
 * Forgets the session on this device when the API couldn't be told: the web
 * server shares the API's origin, so it can delete the API's cookies. The
 * refresh token stays in the API's database until it expires.
 */
export async function forgetSession() {
  const jar = await cookies();
  jar.delete({ name: ACCESS_COOKIE, path: "/" });
  jar.delete({ name: CSRF_COOKIE, path: "/" });
  jar.delete({ name: REFRESH_COOKIE, path: "/api/v1/auth" });
}
