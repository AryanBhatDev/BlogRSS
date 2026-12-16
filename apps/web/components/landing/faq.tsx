const QUESTIONS = [
  {
    q: "What does BlogRSS cost?",
    a: "Nothing. Make an account with your email and a password, and start adding blogs.",
  },
  {
    q: "Which feeds does it read?",
    a: "RSS 0.9x, 1.0 and 2.0, Atom 0.3 and 1.0, and JSON Feed. Paste a site's address and BlogRSS finds the feed for you.",
  },
  {
    q: "Can I bring my subscriptions from another reader?",
    a: "Yes. Import an OPML file in Settings, and export one whenever you want to take your list elsewhere.",
  },
  {
    q: "How often are blogs checked for new posts?",
    a: "Each feed on its own schedule, between every 15 minutes and once a day, depending on how often it posts and what the feed asks for.",
  },
  {
    q: "Can I read the whole article?",
    a: "You see what the feed sends. When a feed sends only a summary, Load full article fetches the rest from the blog's page.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes, in your phone's browser. The sidebar becomes a drawer, and every control is sized for a finger.",
  },
];

/** Two columns: the heading on the left third, the answers on the right two thirds. */
export function Faq() {
  return (
    <section id="faq" className="lp-section" aria-labelledby="faq-title">
      <div className="lp-wrap lp-faq">
        <div className="lp-head">
          <p className="lp-eyebrow">04 / Questions</p>
          <h2 id="faq-title" className="lp-h2">
            Questions. <span className="text-text-3">Short answers.</span>
          </h2>
        </div>
        <div className="lp-faq-list">
          {QUESTIONS.map(({ q, a }) => (
            <details key={q} className="lp-faq-item" name="faq">
              <summary className="lp-faq-q">
                {q}
                <svg viewBox="0 0 16 16" aria-hidden className="lp-faq-chevron size-4">
                  <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </summary>
              <p className="lp-faq-a">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
