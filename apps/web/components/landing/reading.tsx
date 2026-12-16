import { ReadingSplit } from "./reading-split";
import { SectionHead } from "./section-head";

export function Reading() {
  return (
    <section id="reading" className="lp-section" aria-labelledby="reading-title">
      <div className="lp-wrap">
        <SectionHead
          id="reading-title"
          eyebrow="03 / Reading"
          title="Read any post your way."
          rest="Text size, line width and a serif, kept on each device."
        />
        <ReadingSplit />
      </div>
    </section>
  );
}
