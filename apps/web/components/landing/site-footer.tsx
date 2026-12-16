import { Mark } from "./mark";
import { SECTIONS } from "./sections";

export function SiteFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap lp-footer-grid">
        <div>
          <p className="lp-brand">
            <Mark />
            BlogRSS
          </p>
          <p className="text-text-3 mt-3 max-w-72 text-sm">
            A calm, colourful place to read the blogs you follow.
          </p>
        </div>
        <nav aria-label="Page" className="lp-footer-col">
          <p className="lp-footer-head">Product</p>
          {SECTIONS.map((s) => (
            <a key={s.href} href={s.href} className="lp-footer-link">
              {s.label}
            </a>
          ))}
        </nav>
        <nav aria-label="Account" className="lp-footer-col">
          <p className="lp-footer-head">Account</p>
          <a href="/register" className="lp-footer-link">
            Start free
          </a>
          <a href="/login" className="lp-footer-link">
            Log in
          </a>
        </nav>
      </div>
      <p className="lp-wrap lp-legal">© 2026 BlogRSS</p>
    </footer>
  );
}
