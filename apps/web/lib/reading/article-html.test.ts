import { describe, expect, it } from "vitest";
import { prepareArticle } from "./article-html";

const reserved = (html: string) => prepareArticle(html).split("data-unsized").length - 1;

describe("prepareArticle", () => {
  it("lets the keyboard reach code blocks and tables", () => {
    expect(prepareArticle("<pre>a</pre><table><tr></tr></table><predicate>")).toBe(
      '<pre tabindex="0">a</pre><table tabindex="0"><tr></tr></table><predicate>',
    );
  });

  it("marks a picture whose size the feed doesn't give", () => {
    expect(prepareArticle('<p><img src="/a.png"></p>')).toBe(
      '<p><img data-unsized="" src="/a.png"></p>',
    );
  });

  it.each([
    ["on its own", '<img src="/a.png"/>'],
    ["in a link", '<p><a href="/a"> <img src="/a.png"></a></p>'],
    ["with a caption", '<figure><img src="/a.png" alt="1 > 0"><figcaption>A</figcaption></figure>'],
    ["in a picture", '<picture><source srcset="/a.webp"><img src="/a.png"></picture>'],
    ["with a width only", '<p><img src="/a.png" width="800"></p>'],
    ["with sizes in percent", '<p><img src="/a.png" width="100%" height="400"></p>'],
    ["before a line break", '<p><img src="/a.png"><br>Photo: Ana</p>'],
  ])("marks one %s", (_, html) => expect(reserved(html)).toBe(1));

  it.each([
    ["whose size is known", '<p><img src="/a.png" width="800" height="600"></p>'],
    ["in a line of text", '<p>Hello <img src="/smile.png"></p>'],
    ["that starts a line of text", '<p><img src="/smile.png"> Hello</p>'],
  ])("leaves one %s alone", (_, html) => expect(reserved(html)).toBe(0));

  it("marks each of several pictures in a row", () => {
    expect(reserved('<p><img src="/a.png"> <img src="/b.png"></p>')).toBe(2);
  });
});
