/** Shorter than this, a feed most likely sent only the start of the article. */
const SHORT = 1500;
const TRAILS_OFF = /(…|\.{3})\]?\s*(the post .{0,300} appeared first on .{0,200})?$/i;
const LINKS_ON = /(continue reading|read more|read the (rest|full)).{0,150}$/i;

/**
 * Whether a feed's HTML seems to be an excerpt rather than the article. The
 * API doesn't say, so this reads the text: short, trailing off, or ending in
 * a link to the rest.
 */
export function looksLikeExcerpt(html: string): boolean {
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&(hellip|#8230|#x2026);/gi, "…")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length < SHORT) return true;
  const end = text.slice(-600);
  return TRAILS_OFF.test(end) || LINKS_ON.test(end);
}
