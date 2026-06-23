import { useSiteSettings } from '@/hooks/useSiteSettings';

export function DynamicFooter({ className = '' }: { className?: string }) {
  const { data: settings } = useSiteSettings();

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
            href={settings.social_upwork_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="dynamic-footer-card__label">Upwork</span>
            <span className="dynamic-footer-card__arrow" aria-hidden="true">
              {'\u2197\uFE0E'}
            </span>
          </a>
          <a
            className="dynamic-footer-card"
            href={settings.social_instagram_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="dynamic-footer-card__label">Instagram</span>
            <span className="dynamic-footer-card__arrow" aria-hidden="true">
              {'\u2197\uFE0E'}
            </span>
          </a>
          <a
            className="dynamic-footer-card"
            href={settings.social_linkedin_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="dynamic-footer-card__label">LinkedIn</span>
            <span className="dynamic-footer-card__arrow" aria-hidden="true">
              {'\u2197\uFE0E'}
            </span>
          </a>
          <a
            className="dynamic-footer-card"
            href={settings.booking_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="dynamic-footer-card__label">Book a meeting</span>
            <span className="dynamic-footer-card__arrow" aria-hidden="true">
              {'\u2197\uFE0E'}
            </span>
          </a>
        </div>
        <div className="dynamic-footer-contact">
          <h3>{settings.footer_contact_heading}</h3>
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
