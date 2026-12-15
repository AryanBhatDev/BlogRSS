/**
 * The request header proxy.ts sets to the page's path and query, so server
 * components (which can't see the URL) can send the reader back after /renew.
 */
export const PATH_HEADER = "x-blogrss-path";
