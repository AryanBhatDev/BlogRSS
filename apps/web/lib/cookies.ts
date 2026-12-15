/** The session cookies the Go API sets (apps/api/auth.go). */
export const ACCESS_COOKIE = "blogrss_access";
export const REFRESH_COOKIE = "blogrss_refresh";
/** The one session cookie scripts can read; lives as long as the refresh token. */
export const CSRF_COOKIE = "blogrss_csrf";

/** A cookie's value as this page's scripts see it, or undefined. */
export function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const prefix = `${name}=`;
  return document.cookie
    .split("; ")
    .find((c) => c.startsWith(prefix))
    ?.slice(prefix.length);
}
