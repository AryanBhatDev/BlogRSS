import { describe, expect, it } from "vitest";
import { returnPath } from "./return-path";

describe("returnPath", () => {
  it("keeps a path on this site, with its query", () => {
    expect(returnPath("/saved?q=rust")).toBe("/saved?q=rust");
  });

  it.each([
    [null],
    [""],
    ["https://evil.example/"],
    ["//evil.example/"],
    ["/\\evil.example"],
    ["saved"],
    ["/login?next=/"],
    ["/renew"],
  ])("falls back to the river for %s", (next) => {
    expect(returnPath(next)).toBe("/");
  });
});
