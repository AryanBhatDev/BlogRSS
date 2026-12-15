import { describe, expect, it } from "vitest";
import { describeAttachment } from "./attachment";

describe("describeAttachment", () => {
  it.each([
    ["audio/mpeg", 34_216_300, "MP3 audio · 34.2 MB"],
    ["audio/x-m4a", 980_000, "M4A audio · 980 KB"],
    ["video/mp4; codecs=avc1", 1_200_000_000, "MP4 video · 1.2 GB"],
    ["image/jpeg", 512, "JPEG image · 512 B"],
    ["application/pdf", 2_000_000, "PDF · 2 MB"],
    ["application/epub+zip", 999_999, "EPUB · 1 MB"],
  ])("says what %s of %i bytes is", (type, length, detail) => {
    expect(describeAttachment({ url: "https://example.com/a", type, length }).detail).toBe(detail);
  });

  it("leaves out a size the feed didn't give", () => {
    const a = { url: "https://example.com/a.mp3", type: "audio/mpeg", length: 0 };
    expect(describeAttachment(a).detail).toBe("MP3 audio");
  });

  it("falls back to the file's ending when the type is missing or generic", () => {
    const url = "https://example.com/data.csv?x=1";
    expect(describeAttachment({ url, type: "", length: 0 }).detail).toBe("CSV file");
    expect(describeAttachment({ url, type: "application/octet-stream", length: 0 }).detail).toBe(
      "CSV file",
    );
    expect(describeAttachment({ url: "https://example.com/", type: "", length: 0 }).detail).toBe(
      "File",
    );
  });

  it("names it after its file, or its site when there is none", () => {
    const name = (url: string) => describeAttachment({ url, type: "", length: 0 }).name;
    expect(name("https://cdn.example.com/shows/Episode%2012.mp3?token=abc")).toBe("Episode 12.mp3");
    expect(name("https://cdn.example.com/")).toBe("cdn.example.com");
    expect(name("https://example.com/100%.mp3")).toBe("100%.mp3");
  });
});
