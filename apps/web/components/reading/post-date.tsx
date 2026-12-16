"use client";

const longDate = new Intl.DateTimeFormat("en-US", { dateStyle: "long" });

/** The post's date, formatted in the reader's time zone, which the server can't know. */
export function PostDate({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} className="inline-block" suppressHydrationWarning>
      {longDate.format(new Date(iso))}
    </time>
  );
}
