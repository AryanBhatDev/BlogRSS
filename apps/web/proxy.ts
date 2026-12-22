import { type NextRequest, NextResponse } from "next/server";
import { returnPath } from "@/lib/api/return-path";
import { ACCESS_COOKIE, CSRF_COOKIE } from "@/lib/cookies";
import { PATH_HEADER } from "@/lib/path-header";
import { PREFERENCES_COOKIE, PREFERENCES_MAX_AGE } from "@/lib/preferences";

// Pages anyone can open. Every other page needs a session.
const AUTH_PAGES = ["/login", "/register"];
const RENEW_PAGE = "/renew";
// The landing page, prebuilt. Signed-out visitors see it at /.
const LANDING_PAGE = "/welcome";

/**
 * Route protection, before any app page renders. The access cookie lives 15
 * minutes; the refresh cookie is scoped to the auth endpoints, so a page
 * request can't see it. Without an access cookie a reader who may still have
 * a session goes to /renew, which refreshes in the browser and comes back, or
 * ends at login. The CSRF cookie lives as long as the refresh token, so
 * without it there is nothing to renew: straight to login.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = request.cookies.has(ACCESS_COOKIE);

  if (pathname === RENEW_PAGE || pathname === LANDING_PAGE) return NextResponse.next();

  if (AUTH_PAGES.includes(pathname)) {
    if (!signedIn) return NextResponse.next();
    const next = returnPath(request.nextUrl.searchParams.get("next"));
    return NextResponse.redirect(new URL(next, request.url));
  }

  const renewable = request.cookies.has(CSRF_COOKIE);

  // Nothing to renew at the front door: the landing page. Never cached as /,
  // which a signed-in reader gets as the river.
  if (!signedIn && !renewable && pathname === "/") {
    const response = NextResponse.rewrite(new URL(LANDING_PAGE, request.url));
    response.headers.set("Cache-Control", "private, no-cache");
    return response;
  }

  if (!signedIn) {
    const url = new URL(renewable ? RENEW_PAGE : "/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  // The app layout can't see the URL; it needs it to come back after a renewal.
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, pathname + search);
  // Never keep a signed-in page where the back button could show it later.
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Cache-Control", "private, no-store");
  // Safari keeps a cookie set by a script for only 7 days, so send it back as
  // the server's own. Only when a page loads: a prefetch could answer late
  // and undo what the reader has just changed.
  const preferences = request.cookies.get(PREFERENCES_COOKIE);
  if (preferences && request.headers.get("sec-fetch-dest") === "document") {
    response.cookies.set(PREFERENCES_COOKIE, preferences.value, {
      maxAge: PREFERENCES_MAX_AGE,
      path: "/",
      sameSite: "lax",
    });
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|landing/|favicon.ico|icon.svg|apple-icon.png|sitemap.xml|robots.txt|llms.txt|\\.well-known/).*)",
  ],
};
