import { QUESTIONS } from "@/lib/landing/questions";

/** Two columns: the heading on the left third, the answers on the right two thirds. */
export function Faq() {
  return (
    <section id="faq" className="lp-section" aria-labelledby="faq-title">
      <div className="lp-wrap lp-faq">
        <div className="lp-head">
          <p className="lp-eyebrow">04 / Questions</p>
          <h2 id="faq-title" className="lp-h2">
            Questions <span className="text-text-3">about BlogRSS.</span>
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
