import type { Enclosure } from "@repo/api-types";

const KIND: Record<string, string> = { audio: " audio", video: " video", image: " image" };
/** Subtypes whose everyday name differs from the MIME type's. */
const FORMAT: Record<string, string> = {
  "audio/mpeg": "MP3",
  "audio/mp4": "M4A",
  "application/epub+zip": "EPUB",
};
const UNITS = ["B", "KB", "MB", "GB"];

/** An attachment in words: its file name, and "MP3 audio · 34.2 MB". */
export function describeAttachment({ url, type, length }: Enclosure) {
  const { pathname, hostname } = new URL(url);
  const file = decode(pathname.split("/").pop() ?? "");
  const detail = [describeType(type, file), length > 0 && describeSize(length)];
  return { name: file || hostname, detail: detail.filter(Boolean).join(" · ") };
}

function describeType(type: string, file: string) {
  const mime = type.replace(/;.*/, "").trim().toLowerCase();
  const [kind = "", subtype] = mime.split("/");
  if (!subtype || mime === "application/octet-stream") {
    const ending = /\.(\w{1,5})$/.exec(file)?.[1];
    return ending ? `${ending.toUpperCase()} file` : "File";
  }
  return (FORMAT[mime] ?? subtype.replace(/^x-/, "").toUpperCase()) + (KIND[kind] ?? "");
}

/** Decimal units to one place, as podcast apps and file managers show them. */
function describeSize(bytes: number) {
  let n = bytes;
  let unit = 0;
  // 999.95 and up would round to "1000".
  while (n >= 999.95 && unit < UNITS.length - 1) {
    n /= 1000;
    unit += 1;
  }
  return `${Number(n.toFixed(1))} ${UNITS[unit]}`;
}

function decode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
