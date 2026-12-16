import { Bento } from "./bento";
import { SectionHead } from "./section-head";

export function Features() {
  return (
    <section id="features" className="lp-section" aria-labelledby="features-title">
      <div className="lp-wrap">
        <SectionHead
          id="features-title"
          eyebrow="02 / Features"
          title="One river, arranged your way."
          rest="Colours, folders and search for every blog you follow."
        />
        <Bento />
      </div>
    </section>
  );
}
