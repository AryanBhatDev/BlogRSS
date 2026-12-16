import { describe, expect, it } from "vitest";
import { covers, markReadTarget, searchHref, searchScope, viewAt } from "./views";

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

describe("what Mark all as read covers in a view", () => {
  it.each([
    ["/", { scope: {}, river: {} }],
    ["/unread", { scope: {}, river: { unread: true } }],
    ["/feeds/f1", { scope: { feedId: "f1" }, river: { feedId: "f1" } }],
    ["/folders/d1", { scope: { folderId: "d1" }, river: { folderId: "d1" } }],
    ["/saved", null],
    ["/search", null],
    ["/posts/p1", null],
  ])("%s", (path, target) => {
    expect(markReadTarget(viewAt(path))).toEqual(target);
  });
});

describe("covers", () => {
  const inFolder = { feed: { id: "f1" }, folderId: "d1" };
  const loose = { feed: { id: "f2" }, folderId: null };
  it.each([
    [{}, inFolder, true],
    [{}, loose, true],
    [{ feedId: "f1" }, inFolder, true],
    [{ feedId: "f1" }, loose, false],
    [{ folderId: "d1" }, inFolder, true],
    [{ folderId: "d1" }, loose, false],
  ])("scope %j covers %j: %s", (scope, sub, expected) => {
    expect(covers(scope, sub)).toBe(expected);
  });
});
