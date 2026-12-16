import { Explainer } from "./explainer";
import { SectionHead } from "./section-head";

const STEPS = [
  {
    title: "Paste a blog's address",
    body: "The site's own address is enough. BlogRSS follows its feed link, or tries the usual places such as /feed and /rss.xml.",
  },
  {
    title: "BlogRSS checks it for you",
    body: "Each feed gets its own schedule, from every 15 minutes to once a day, set by how often it posts and by what the feed asks for.",
  },
  {
    title: "New posts wait for you",
    body: "They gather in a pill at the top of your river. Choose it and they join the list, each marked in its blog's colour.",
  },
];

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
          rest="BlogRSS finds the feed and keeps it fresh."
        />
        <div className="lp-how">
          <ol className="lp-steps">
            {STEPS.map((step, i) => (
              <li key={step.title} className="lp-step">
                <span className="lp-step-num">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="lp-step-title">{step.title}</h3>
                <p className="lp-step-body">{step.body}</p>
              </li>
            ))}
          </ol>
          <Explainer />
        </div>
      </div>
    </section>
  );
}
