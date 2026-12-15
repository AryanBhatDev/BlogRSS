import { describe, expect, it } from "vitest";
import { searchHref, searchScope, viewAt } from "./views";

describe("a search is a URL", () => {
  it("keeps quotes and minus signs, and reads back as the same view", () => {
    const href = searchHref('"slow web" -ads', { feedId: "f1" });
    expect(href).toBe("/search?q=%22slow+web%22+-ads&feedId=f1");
    const url = new URL(href, "https://blogrss.example");
    expect(viewAt(url.pathname, url.search)).toEqual({ kind: "search", feedId: "f1" });
  });

  it("leaves out what isn't set", () => {
    expect(searchHref("tea", {})).toBe("/search?q=tea");
    expect(searchHref("", {})).toBe("/search");
    expect(searchHref("", { folderId: "d1" })).toBe("/search?folderId=d1");
  });
});

describe("what a search started from a view covers", () => {
  it.each([
    ["/", "", {}],
    ["/unread", "", {}],
    ["/posts/p1", "", {}],
    ["/feeds/f1", "", { feedId: "f1" }],
    ["/folders/d1", "", { folderId: "d1" }],
    ["/search", "?q=tea&folderId=d1", { folderId: "d1" }],
    ["/search", "?q=tea", {}],
  ])("%s%s", (path, query, scope) => {
    expect(searchScope(viewAt(path, query))).toEqual(scope);
  });
});
