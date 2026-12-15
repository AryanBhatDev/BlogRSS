// The HTML is the API's own sanitised output, so tags are well formed and
// attribute values are always quoted.
const IMG = /<img(?=[\s/>])((?:[^>"]|"[^"]*")*)>/gi;
const STARTS_BLOCK =
  /(?:^|<(?:p|div|figure|picture|center|li|td)(?:\s[^>]*)?>|<\/(?:p|div|figure|h[1-6])>|<(?:br|source|img)(?:\s(?:[^>"]|"[^"]*")*)?\/?>)\s*(?:<a(?:\s[^>]*)?>\s*)?$/i;
const ENDS_BLOCK =
  /^\s*(?:<\/a>\s*)?(?:$|<\/(?:p|div|figure|picture|center|li|td)>|<(?:p|div|figure|figcaption|br|img|a|h[1-6])[\s/>])/i;

/**
 * Gets an article ready to show:
 * - code blocks and tables scroll sideways, so keyboard readers can reach them;
 * - a picture whose size the feed doesn't give is marked `data-unsized`, so
 *   the page can keep a place for it (article.css, use-picture-sizes.ts).
 *   Only one that stands alone: in a line of text it's probably an emoji.
 */
export function prepareArticle(html: string): string {
  return html
    .replace(/<(pre|table)(?=[\s>])/gi, '<$1 tabindex="0"')
    .replace(IMG, (img, attrs: string, at: number, all: string) => {
      const sized = /\swidth="\d+"/i.test(attrs) && /\sheight="\d+"/i.test(attrs);
      const alone =
        STARTS_BLOCK.test(all.slice(Math.max(0, at - 2000), at)) &&
        ENDS_BLOCK.test(all.slice(at + img.length, at + img.length + 200));
      return sized || !alone ? img : `<img data-unsized=""${attrs}>`;
    });
}
