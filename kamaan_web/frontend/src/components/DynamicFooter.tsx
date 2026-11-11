import { FormEvent, useState, type ReactNode } from 'react';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import { submitSiteForm } from '@/lib/submitSiteForm';
import { formMetaEventId, newEventId, trackBookCallClick, trackEvent, trackLead, trackSocialClick, trackWhatsAppClick } from '@/lib/analytics';
import { useLocale } from '@/lib/locale';
import { DE, DE_PHONE_DISPLAY, DE_PHONE_TEL, DE_WHATSAPP_NUMBER } from '@/i18n/de';

/** Marks leads from the German site so the team can tell them apart in the inbox / CRM. */
export const DE_LEAD_TAG = '[Deutsche Website]';

type FooterCard = {
  key: string;
  label: ReactNode;
  href: string;
  external: boolean;
  onClick: () => void;
};

export function DynamicFooter({ className = '' }: { className?: string }) {
  const { data: settings } = useSiteSettings();
  const de = useLocale() === 'de';
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    setSubmitting(true);
    const eventId = newEventId();
    const message = String(fd.get('message') || '');
    try {
      await submitSiteForm({
        source: 'footer',
        name: String(fd.get('name') || ''),
        email: String(fd.get('email') || ''),
        phone: String(fd.get('phone') || ''),
        subject: String(fd.get('subject') || ''),
        message: de ? `${DE_LEAD_TAG} ${message}` : message,
        website: String(fd.get('website') || ''),
        meta_event_id: formMetaEventId(eventId),
      });
      trackLead('footer', eventId);
      form.reset();
      window.alert(settings.contact_success_message);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : de ? DE.footer.error : 'Could not send your message.');
    } finally {
      setSubmitting(false);
    }
  };

  const instagram: FooterCard = {
    key: 'instagram',
    label: 'Instagram',
    href: settings.social_instagram_url,
    external: true,
    onClick: () => trackSocialClick('instagram'),
  };
  const linkedin: FooterCard = {
    key: 'linkedin',
    label: 'LinkedIn',
    href: settings.social_linkedin_url,
    external: true,
    onClick: () => trackSocialClick('linkedin'),
  };
  const book: FooterCard = {
    key: 'book',
    label: de ? DE.footer.book : 'Book a meeting',
    href: settings.booking_url,
    external: true,
    onClick: () => trackBookCallClick('footer_card'),
  };

  // German site: German phone + WhatsApp instead of Upwork, Instagram instead of LinkedIn.
  const cards: FooterCard[] = de
    ? [
        {
          key: 'call',
          label: (
            <>
              {DE.footer.call}
              <span className="dynamic-footer-card__sub">{DE_PHONE_DISPLAY}</span>
            </>
          ),
          href: `tel:${DE_PHONE_TEL}`,
          external: false,
          onClick: () => trackEvent('phone_click', { link_location: 'footer_card_de' }),
        },
        {
          key: 'whatsapp',
          label: DE.footer.whatsapp,
          href: `https://wa.me/${DE_WHATSAPP_NUMBER}`,
          external: true,
          onClick: () => trackWhatsAppClick('footer_card_de'),
        },
        instagram,
        book,
      ]
    : [
        {
          key: 'upwork',
          label: 'Upwork',
          href: settings.social_upwork_url,
          external: true,
          onClick: () => trackSocialClick('upwork'),
        },
        instagram,
        linkedin,
        book,
      ];

  return (
    <section
      className={`dynamic-footer ${className}`.trim()}
      id="dynamic-footer"
      aria-label={de ? 'Kontakt' : 'Footer contact'}
    >
      <div className="dynamic-footer-grid">
        <div className="dynamic-footer-cards">
          {cards.map((card) => (
            <a
              key={card.key}
              className="dynamic-footer-card"
              href={card.href}
              {...(card.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              onClick={card.onClick}
            >
              <span className="dynamic-footer-card__label">{card.label}</span>
              <span className="dynamic-footer-card__arrow" aria-hidden="true">
                {'↗︎'}
              </span>
            </a>
          ))}
        </div>
        <div className="dynamic-footer-contact">
          <h3>{settings.footer_contact_heading}</h3>
          <form className="dynamic-footer-form" method="post" onSubmit={(e) => void onSubmit(e)}>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="dynamic-footer-honeypot" aria-hidden="true" />
            <input type="text" name="name" autoComplete="name" placeholder={de ? DE.footer.name : 'Name*'} required />
            <input type="email" name="email" autoComplete="email" placeholder={de ? DE.footer.email : 'Email*'} required />
            <input type="tel" name="phone" autoComplete="tel" placeholder={de ? DE.footer.phone : 'Phone'} />
            <input type="text" name="subject" autoComplete="off" placeholder={de ? DE.footer.subject : 'Subject'} />
            <textarea name="message" autoComplete="off" placeholder={de ? DE.footer.message : 'Your message*'} required />
            <button type="submit" className="dynamic-footer-btn" disabled={submitting}>
              {submitting ? (de ? DE.footer.sending : 'Sending…') : de ? DE.footer.send : 'Send Message'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
