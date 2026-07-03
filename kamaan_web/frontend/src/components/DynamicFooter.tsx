import { FormEvent, useState } from 'react';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import { submitSiteForm } from '@/lib/submitSiteForm';
import { newEventId, trackBookCallClick, trackLead, trackSocialClick } from '@/lib/analytics';

export function DynamicFooter({ className = '' }: { className?: string }) {
  const { data: settings } = useSiteSettings();
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    setSubmitting(true);
    const eventId = newEventId();
    try {
      await submitSiteForm({
        source: 'footer',
        name: String(fd.get('name') || ''),
        email: String(fd.get('email') || ''),
        phone: String(fd.get('phone') || ''),
        subject: String(fd.get('subject') || ''),
        message: String(fd.get('message') || ''),
        website: String(fd.get('website') || ''),
        meta_event_id: eventId,
      });
      trackLead('footer', eventId);
      form.reset();
      window.alert(settings.contact_success_message);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not send your message.');
    } finally {
      setSubmitting(false);
    }
  };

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
            onClick={() => trackSocialClick('upwork')}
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
            onClick={() => trackSocialClick('instagram')}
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
            onClick={() => trackSocialClick('linkedin')}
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
            onClick={() => trackBookCallClick('footer_card')}
          >
            <span className="dynamic-footer-card__label">Book a meeting</span>
            <span className="dynamic-footer-card__arrow" aria-hidden="true">
              {'\u2197\uFE0E'}
            </span>
          </a>
        </div>
        <div className="dynamic-footer-contact">
          <h3>{settings.footer_contact_heading}</h3>
          <form className="dynamic-footer-form" method="post" onSubmit={(e) => void onSubmit(e)}>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="dynamic-footer-honeypot" aria-hidden="true" />
            <input type="text" name="name" autoComplete="name" placeholder="Name*" required />
            <input type="email" name="email" autoComplete="email" placeholder="Email*" required />
            <input type="tel" name="phone" autoComplete="tel" placeholder="Phone" />
            <input type="text" name="subject" autoComplete="off" placeholder="Subject" />
            <textarea name="message" autoComplete="off" placeholder="Your message*" required />
            <button type="submit" className="dynamic-footer-btn" disabled={submitting}>
              {submitting ? 'Sending…' : 'Send Message'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
