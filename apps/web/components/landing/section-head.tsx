import type { ReactNode } from "react";

/**
 * A section's opening (DESIGN-DIRECTIONS.md section 6): mono eyebrow, the
 * two-tone H2 (lead phrase in text-1, the rest in text-3, one element) and
 * an optional lead.
 */
export function SectionHead({
  id,
  eyebrow,
  title,
  rest,
  lead,
}: {
  id: string;
  eyebrow: string;
  title: string;
  rest: string;
  lead?: ReactNode;
}) {
  return (
    <div className="lp-head">
      <p className="lp-eyebrow">{eyebrow}</p>
      <h2 id={id} className="lp-h2">
        {title} <span className="text-text-3">{rest}</span>
      </h2>
      {lead && <p className="lp-lead">{lead}</p>}
    </div>
  );
}
