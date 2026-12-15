import { describe, expect, it } from "vitest";
import { relativeTime } from "./relative-time";

const now = new Date("2026-12-15T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
const MIN = 60_000;

describe("relativeTime", () => {
  it.each([
    [ago(20_000), "now"],
    [ago(-5 * MIN), "now"], // a clock a little ahead
    [ago(1 * MIN), "1m"],
    [ago(59 * MIN), "59m"],
    [ago(60 * MIN), "1h"],
    [ago(23 * 60 * MIN), "23h"],
    [ago(24 * 60 * MIN), "1d"],
    [ago(6 * 24 * 60 * MIN), "6d"],
  ])("%s reads %s", (iso, expected) => {
    expect(relativeTime(iso, now)).toBe(expected);
  });

  it("names the day after a week, and the year when it isn't this one", () => {
    expect(relativeTime("2026-12-01T09:00:00Z", now)).toBe("Dec 1");
    expect(relativeTime("2025-03-09T09:00:00Z", now)).toBe("Mar 9, 2025");
  });
});
