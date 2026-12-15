"use client";

import { usePost } from "@/lib/queries/post";
import { describeAttachment } from "@/lib/reading/attachment";
import "./reading-tools.css";

/** The files a post came with, such as a podcast episode. Each opens in a new tab. */
export function Attachments({ id }: { id: string }) {
  // The API leaves the address empty when the feed's isn't a web address.
  const files = usePost(id, (p) =>
    p.enclosures.filter((e) => e.url !== "").map((e) => ({ url: e.url, ...describeAttachment(e) })),
  );
  if (!files?.length) return null;
  return (
    <section className="mt-8 text-sm">
      <h2 id="attachments" className="text-text-1 font-medium">
        Attachments
      </h2>
      <ul aria-labelledby="attachments" className="divide-line-1 mt-2 divide-y">
        {files.map((file, i) => (
          // A feed may list one file twice.
          // biome-ignore lint/suspicious/noArrayIndexKey: the list never reorders.
          <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
            <a
              href={file.url}
              target="_blank"
              rel="noopener noreferrer"
              dir="auto"
              className="attachment-name min-w-0"
            >
              {file.name}
            </a>
            <span className="text-text-3 min-w-0 wrap-anywhere tabular-nums">{file.detail}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
