import { describe, expect, it } from "vitest";
import { neighbours } from "./neighbours";

const post = (id: string, day: number) => ({ id, sortAt: `2026-12-0${day}T09:00:00Z` });
const newest = post("d", 8);
const second = post("c", 6);
const oldest = post("a", 2);
const river = [newest, second, post("b", 4), oldest];

describe("neighbours", () => {
  it("finds the newer and the older post", () => {
    expect(neighbours(river, second, false)).toMatchObject({
      previous: { id: "d" },
      next: { id: "b" },
    });
  });

  it("stops at both ends", () => {
    expect(neighbours(river, newest, false).previous).toBeNull();
    expect(neighbours(river, oldest, false)).toMatchObject({ next: null, needsMore: false });
  });

  it("places a post that has left the river, such as a read one in Unread, by its time", () => {
    expect(neighbours(river, post("x", 5), false)).toMatchObject({
      previous: { id: "c" },
      next: { id: "b" },
    });
    // Same time: the river orders by id, highest first.
    expect(neighbours(river, post("bb", 4), false)).toMatchObject({
      previous: { id: "c" },
      next: { id: "b" },
    });
  });

  it("asks for more of the river when the next post isn't loaded", () => {
    expect(neighbours(river, oldest, true)).toMatchObject({ next: null, needsMore: true });
    expect(neighbours(river, newest, true).needsMore).toBe(false);
  });

  it("knows no previous post until the river has loaded past this one", () => {
    expect(neighbours(river, post("old", 1), true)).toEqual({
      previous: null,
      next: null,
      needsMore: true,
    });
    expect(neighbours(river, post("old", 1), false).previous).toMatchObject({ id: "a" });
  });
});
