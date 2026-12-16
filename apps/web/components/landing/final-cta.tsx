import { DrawnLine } from "./drawn-line";

/** The only centred section, on the river's ground: a line that draws itself once. */
export function FinalCta() {
  return (
    <section className="lp-section lp-final" aria-labelledby="final-title">
      <div className="lp-wrap lp-final-inner">
        <DrawnLine />
        <h2 id="final-title" className="lp-h2 lp-final-title">
          Start your river.{" "}
          <span className="text-text-3">Your first blog is one address away.</span>
        </h2>
        <div className="lp-actions lp-final-actions">
          <a href="/register" className="lp-pill" data-variant="primary" data-size="lg">
            Start free
          </a>
          <a href="/login" className="lp-pill" data-variant="secondary" data-size="lg">
            Log in
          </a>
        </div>
      </div>
    </section>
  );
}
