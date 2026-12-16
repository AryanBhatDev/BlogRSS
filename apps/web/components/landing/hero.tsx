import { HeroDemo } from "./hero-demo";

/** First screen: what BlogRSS is, one hard fact, and the real river running. */
export function Hero() {
  return (
    <section className="lp-hero" aria-labelledby="hero-title">
      <div className="lp-wrap">
        <h1 id="hero-title" className="lp-h1" data-enter="1">
          A feed reader for the blogs you follow,{" "}
          <span className="text-text-3">each in its own colour.</span>
        </h1>
        <p className="lp-lead lp-hero-lead" data-enter="1">
          Subscribe to any blog's feed. Every new post lands in one river, newest first, beside its
          blog's colour, and waits for you to bring it in.
        </p>
        <div className="lp-actions" data-enter="2">
          <a href="/register" className="lp-pill" data-variant="primary" data-size="lg">
            Start free
          </a>
          <a href="/login" className="lp-pill" data-variant="secondary" data-size="lg">
            Log in
          </a>
        </div>
        <p className="lp-fact" data-enter="2">
          <span>Free</span> · <span>RSS, Atom and JSON Feed</span> ·{" "}
          <span>OPML import and export</span>
        </p>
      </div>
      <div className="lp-wrap-wide" data-enter="3">
        <HeroDemo />
      </div>
    </section>
  );
}
