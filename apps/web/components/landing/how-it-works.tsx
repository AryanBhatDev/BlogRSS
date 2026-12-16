import { HowSteps } from "./how-steps";
import { SectionHead } from "./section-head";

/**
 * The lab band: light in both schemes, steps on the left, the explainer on
 * the right. Palette colours are resolved where a palette is named, so the
 * band names Tide for its scheme to take.
 */
export function HowItWorks() {
  return (
    <section
      id="how"
      className="lp-section lp-lab"
      data-palette="tide"
      data-color-scheme="light"
      aria-labelledby="how-title"
    >
      <div className="lp-wrap">
        <SectionHead
          id="how-title"
          eyebrow="01 / How it works"
          title="Follow a blog in one step."
          rest="Its posts come to you, ready to read."
        />
        <HowSteps />
      </div>
    </section>
  );
}
