import { Link } from 'react-router-dom';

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
            Upwork
          </a>
          <a
            className="dynamic-footer-card"
            href="https://www.fiverr.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            Fiverr
          </a>
          <a
            className="dynamic-footer-card"
            href="https://www.linkedin.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            LinkedIn
          </a>
          <Link className="dynamic-footer-card" to="/contact">
            Book a meeting
          </Link>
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
