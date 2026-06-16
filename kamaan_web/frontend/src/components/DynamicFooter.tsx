import { BOOKING_URL } from '@/lib/booking';

export function DynamicFooter({ className = '' }: { className?: string }) {
  return (
    <section
      className={`dynamic-footer ${className}`.trim()}
      id="dynamic-footer"
      aria-label="Footer contact"
    >
      <div className="dynamic-footer-grid">
        <div className="dynamic-footer-cards">
          <a
            className="dynamic-footer-card"
            href="https://www.upwork.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="dynamic-footer-card__label">Upwork</span>
            <span className="dynamic-footer-card__arrow" aria-hidden="true">
              ↗
            </span>
          </a>
          <a
            className="dynamic-footer-card"
            href="https://www.fiverr.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="dynamic-footer-card__label">Fiverr</span>
            <span className="dynamic-footer-card__arrow" aria-hidden="true">
              ↗
            </span>
          </a>
          <a
            className="dynamic-footer-card"
            href="https://www.linkedin.com/company/kamaansolutions"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="dynamic-footer-card__label">LinkedIn</span>
            <span className="dynamic-footer-card__arrow" aria-hidden="true">
              ↗
            </span>
          </a>
          <a
            className="dynamic-footer-card"
            href={BOOKING_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="dynamic-footer-card__label">Book a meeting</span>
            <span className="dynamic-footer-card__arrow" aria-hidden="true">
              ↗
            </span>
          </a>
        </div>
        <div className="dynamic-footer-contact">
          <h3>Interested but don&apos;t know where to start?</h3>
          <form className="dynamic-footer-form" action="#" method="post" onSubmit={(e) => e.preventDefault()}>
            <input type="text" name="name" autoComplete="name" placeholder="Name*" required />
            <input type="email" name="email" autoComplete="email" placeholder="Email*" required />
            <input type="tel" name="phone" autoComplete="tel" placeholder="Phone" />
            <input type="text" name="subject" autoComplete="off" placeholder="Subject" />
            <textarea name="message" autoComplete="off" placeholder="Your message*" required />
            <button type="submit" className="dynamic-footer-btn">
              Send Message
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
