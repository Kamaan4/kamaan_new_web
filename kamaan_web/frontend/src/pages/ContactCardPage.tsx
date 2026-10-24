import { useEffect, type ReactNode } from 'react';
import { Seo } from '@/components/Seo';
import { trackBookCallClick, trackPageView, trackSocialClick, trackWhatsAppClick, trackEvent } from '@/lib/analytics';
import '@/css/contactCard.css';

/*
 * Aubi's digital business card — kamaansolutions.com/aubi
 * Hidden on purpose: not in the menu, footer or sitemap, and marked "noindex"
 * so Google won't list it. To change a link, edit the LINKS list below.
 */

const BASE = import.meta.env.BASE_URL || '/';
const PHOTO = `${BASE}team-marketing/images/hero-photo.png`;
const VCARD = `${BASE}aubi-khan.vcf`;

const WHATSAPP_NUMBER = '923227226598';
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Hi Aubi, we just met at the event!')}`;
const BOOKING_URL = 'https://calendar.app.google/iiEgTzZgiza6uzX38';
const EMAIL = 'Aubi@kamaansolutions.com';

type CardLink = {
  key: string;
  label: string;
  sub: string;
  href: string;
  icon: ReactNode;
  onClick?: () => void;
  download?: string;
  external?: boolean;
};

const svg = (path: ReactNode) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {path}
  </svg>
);

const ICONS = {
  save: svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7" /><path d="M18 14v6M15 17h6" /></>),
  whatsapp: (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  ),
  calendar: svg(<><rect x="3" y="4.5" width="18" height="16" rx="2.5" /><path d="M3 9.5h18M8 2.5v4M16 2.5v4" /></>),
  instagram: svg(<><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" /></>),
  linkedin: (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
      <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4V21H3V9.75Zm6.5 0h3.8v1.6h.06c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.77 2.65 4.77 6.1V21h-4v-5c0-1.2 0-2.75-1.68-2.75-1.68 0-1.94 1.3-1.94 2.66V21h-4V9.75Z" />
    </svg>
  ),
  mail: svg(<><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m3.5 6.5 8.5 6.5 8.5-6.5" /></>),
  globe: svg(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" /></>),
  arrow: svg(<path d="M7 17 17 7M9 7h8v8" />),
};

const LINKS: CardLink[] = [
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    sub: '+92 322 7226598',
    href: WHATSAPP_URL,
    icon: ICONS.whatsapp,
    external: true,
    onClick: () => trackWhatsAppClick('contact_card'),
  },
  {
    key: 'website',
    label: 'Website',
    sub: 'kamaansolutions.com/team/aubi',
    href: '/team/aubi',
    icon: ICONS.globe,
    onClick: () => trackEvent('contact_card_click', { link: 'website' }),
  },
  {
    key: 'booking',
    label: 'Book a call',
    sub: 'Pick a time that suits you',
    href: BOOKING_URL,
    icon: ICONS.calendar,
    external: true,
    onClick: () => trackBookCallClick('contact_card'),
  },
  {
    key: 'instagram',
    label: 'Instagram',
    sub: '@aubi.khan',
    href: 'https://www.instagram.com/aubi.khan/',
    icon: ICONS.instagram,
    external: true,
    onClick: () => trackSocialClick('instagram_personal'),
  },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    sub: 'in/aubikhan',
    href: 'https://www.linkedin.com/in/aubikhan/',
    icon: ICONS.linkedin,
    external: true,
    onClick: () => trackSocialClick('linkedin_personal'),
  },
  {
    key: 'email',
    label: 'Email',
    sub: EMAIL,
    href: `mailto:${EMAIL}`,
    icon: ICONS.mail,
    onClick: () => trackEvent('contact_card_click', { link: 'email' }),
  },
];

function Pill({ link, index }: { link: CardLink; index: number }) {
  return (
    <a
      className={`cc-pill cc-pill--${link.key}`}
      href={link.href}
      onClick={link.onClick}
      download={link.download}
      {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      style={{ animationDelay: `${120 + index * 60}ms` }}
    >
      <span className="cc-pill__icon">{link.icon}</span>
      <span className="cc-pill__text">
        <span className="cc-pill__label">{link.label}</span>
        <span className="cc-pill__sub">{link.sub}</span>
      </span>
      <span className="cc-pill__arrow">{ICONS.arrow}</span>
    </a>
  );
}

export function ContactCardPage() {
  // This page sits outside the main layout, so count the visit here.
  useEffect(() => {
    trackPageView('/aubi');
  }, []);

  return (
    <main className="cc-root">
      <Seo
        title="Aubi Khan · Kamaan"
        description="Aubi Khan, founder of Kamaan Solutions. Save my contact, message me on WhatsApp, or book a call."
        image={PHOTO}
        noindex
      />

      <div className="cc-card">
        <header className="cc-head">
          <div className="cc-photo">
            <span className="cc-photo__inner">
              <img src={PHOTO} alt="Aubi Khan" width={1254} height={1254} />
            </span>
          </div>
          <h1 className="cc-name">Aubi Khan</h1>
          <p className="cc-title">Founder · Kamaan Solutions</p>
          <p className="cc-tagline">Design, development &amp; marketing for brands that want to scale.</p>
        </header>

        <a
          className="cc-save"
          href={VCARD}
          download="Aubi-Khan.vcf"
          onClick={() => trackEvent('contact_card_click', { link: 'save_contact' })}
        >
          {ICONS.save}
          <span>Save my contact</span>
        </a>

        <nav className="cc-links" aria-label="Contact links">
          {LINKS.map((link, i) => (
            <Pill key={link.key} link={link} index={i} />
          ))}
        </nav>

        <footer className="cc-foot">
          <a href="/">
            Kamaan<span>©</span>
          </a>
        </footer>
      </div>
    </main>
  );
}
