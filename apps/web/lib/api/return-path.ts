const AUTH_PAGES = ["/login", "/register", "/renew"];

/**
 * Where to go after logging in or renewing: the `next` path if it is a page
 * on this site (never another origin, never an auth page), else the river.
 */
export function returnPath(next: string | null | undefined): string {
  if (!next?.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/";
  const pathname = next.split(/[?#]/, 1)[0] ?? next;
  if (AUTH_PAGES.includes(pathname)) return "/";
  return next;
}
