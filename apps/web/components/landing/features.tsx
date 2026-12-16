import { Bento } from "./bento";
import { SectionHead } from "./section-head";

export function Features() {
  return (
    <section id="features" className="lp-section" aria-labelledby="features-title">
      <div className="lp-wrap">
        <SectionHead
          id="features-title"
          eyebrow="02 / Features"
          title="Arrange the river."
          rest="Colour each blog, group blogs in folders, search every post."
        />
        <Bento />
      </div>
    </section>
  );
}
