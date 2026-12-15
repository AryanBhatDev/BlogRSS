import { describe, expect, it } from "vitest";
import { looksLikeExcerpt } from "./excerpt";

const long = `<p>${"A whole sentence of the article. ".repeat(100)}</p>`;

describe("looksLikeExcerpt", () => {
  it.each([
    ["a short text", "<p>Only the first lines.</p>"],
    ["nothing at all", ""],
    ["a long text that trails off", long.replace("</p>", "and then…</p>")],
    ["an entity for the dots", long.replace("</p>", "and then [&#8230;]</p>")],
    [
      "WordPress's footer",
      `${long}<p>And [...]</p><p>The post <a href="x">Title</a> appeared first on <a href="y">Blog</a>.</p>`,
    ],
    ["a link to the rest", `${long}<p><a href="x">Continue reading <span>Title</span></a></p>`],
  ])("is true for %s", (_, html) => {
    expect(looksLikeExcerpt(html)).toBe(true);
  });

  it("is false for a long text that ends in a full sentence", () => {
    expect(looksLikeExcerpt(long)).toBe(false);
  });
});
